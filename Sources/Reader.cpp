#include "Reader.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>
#include <string>
#include <zlib.h>
#include <unordered_map>
#include <vector>

// Bounded per-file descriptive complexity metric. Only aggregate counts leave the reader.
static constexpr uint64_t sampleSize=20000;
static constexpr uint64_t hashSeed=14695981039346656037ULL;
struct Complexity {
    std::unordered_map<uint64_t,uint32_t> frequency;
    uint64_t key=hashSeed;
    void add(unsigned char c) { key=(key^(c>='a' && c<='z'?c-32:c))*1099511628211ULL; }
    void finish(GSStats &s) {
        if(s.uniqueSample>=sampleSize)return;
        ++s.uniqueSample;
        auto count=++frequency[key];
        if(count==1){++s.uniqueCount;++s.singletons;}
        else if(count==2)--s.singletons;
        key=hashSeed;
    }
};

// Sequential, read-only QC. No read sequences are retained after a line is consumed.
extern "C" void gs_release(GSStats *s) {
    delete[] s->composition; delete[] s->cycleQuality; delete[] s->cycleBases;
    delete[] s->lengths; delete[] s->phred; delete[] s->tally;
}
extern "C" int gs_inflate(const uint8_t *input, int n, uint8_t *output, int m){
    z_stream z{}; z.next_in=const_cast<Bytef *>(input); z.avail_in=n; z.next_out=output; z.avail_out=m;
    if(inflateInit2(&z,-MAX_WBITS)!=Z_OK) return 0;
    int rc=inflate(&z,Z_FINISH); inflateEnd(&z);
    return rc==Z_STREAM_END && z.total_out==static_cast<uLong>(m);
}
static bool suffix(const std::string& s,const char *tail) {
    size_t n=strlen(tail); return s.size()>=n && !s.compare(s.size()-n,n,tail);
}
extern "C" int gs_scan(const char *path,int fasta, GSStats *s, GSWatch watch,void *context,char *message,int size) {
    *s={}; s->names=14695981039346656037ULL;
    s->composition=new uint64_t[5](); s->cycleQuality=new uint64_t[GS_LIMIT]();
    s->cycleBases=new uint64_t[GS_LIMIT](); s->lengths=new uint64_t[GS_LIMIT+2]();
    s->phred=new uint64_t[94]();
    gzFile file=gzopen(path,"rb");
    if(!file){snprintf(message,size,"无法读取文件。请检查访问权限和本地下载状态。");return 1;}
    gzbuffer(file,1<<18);
    uint64_t row=0, len=0; Complexity sample;
    int state=0;
    std::array<uint8_t,256> map; map.fill(255);
    int i=0;
    for(const char *p="ACGT"; *p;++p) { map[*p]=map[*p+32]=i++; }
    map['U']=map['u']=3;
    for(const char *p="NRYSWKMBDHVX"; *p;++p) map[*p]=map[*p+32]=4;
    auto finish=[&]() {
        sample.finish(*s); ++s->reads; s->bases+=len;
        if(s->reads==1||len<s->first) s->first=len;
        s->last=std::max(s->last,len);
        ++s->lengths[std::min<uint64_t>(len,GS_LIMIT+1)];
        len=0;
    };
    auto line=[&](std::string& b)->const char* {
        row++;
        if(!b.empty() && b.back()=='\r') b.pop_back();
        if(row==1 && b.compare(0,3,"\xEF\xBB\xBF")==0) b.erase(0,3);
        if(fasta && b.empty()) return nullptr;
        if((!fasta && state==0) || (fasta && b[0]=='>')) {
            if(fasta && state) {
                if(!len) return "上一条 FASTA 记录缺少序列。";
                finish();
            }
            if(b.size()<2 || b[0]!=(fasta?'>':'@')) return "记录标题不完整。请确认文件格式和四行式 FASTQ。";
            if(!fasta){
                size_t end=b.find_first_of(" \t"); if(end==std::string::npos) end=b.size();
                if(end>2 && b[end-2]=='/' && (b[end-1]=='1'||b[end-1]=='2'))end-=2;
                if(end<=1) return "缺少读段标识。";
                for(size_t t=1;t<=end;t++) s->names=(s->names^(t==end?0:(unsigned char)b[t]))*1099511628211ULL;
            }
            state=1;return nullptr;
        }
        if(state==1){
            if(b.empty()) return "缺少核酸序列。";
            for(unsigned char c:b){
                if(fasta && (c==' '||c=='\t'))continue;
                int k=map[c]; if(k>4) return "发现不支持的碱基。仅支持未比对的核酸序列。";
                if(s->reads<sampleSize)sample.add(c);
                ++s->composition[k]; if(len<GS_LIMIT) ++s->cycleBases[len]; ++len;
            }
            if(!fasta)state=2;
        } else if(state==2) {
            if(b.empty() || b[0]!='+')return "缺少 + 分隔行。仅支持四行式 FASTQ。";
            state=3;
        } else if(state==3) {
            if(len!=b.size())return "序列与质量值长度不一致。";
            for(size_t j=0;j<len;j++){
                unsigned q=(unsigned char)b[j]-33;
                if(q>93)return "质量值超出 Phred+33 范围。";
                s->quality+=q;s->q20+=(q>=20);s->q30+=(q>=30);
                ++s->phred[q]; if(j<GS_LIMIT) s->cycleQuality[j]+=q;
            }
            finish(); state=0;
        } else return "FASTA 文件应以 > 标题行开头。";
        return nullptr;
    };
    std::string b; b.reserve(1024);
    std::string p(path);
    const char *err=nullptr;
    if((suffix(p,".gz")||suffix(p,".GZ")) && gzdirect(file))err="扩展名为 .gz，但内容不是 gzip 压缩流。";
    char buf[131072]; int n=0, block=0;
    while(!err && (n=gzread(file,buf,sizeof(buf)))>0){
        if((block++%8)==0 && watch && watch(context,gzoffset(file),s->reads)){
            gzclose(file);return 2;
        }
        const char* it=buf; const char* end=buf+n;
        while(it<end) {
            const char *nl=(const char*)memchr(it,'\n',end-it);
            const char *stop=nl?nl:end;
            if(b.size()+(stop-it)>16*1024*1024){err="单行超过 16 MiB。";break;}
            b.append(it,stop-it);
            if(!nl)break;
            err=line(b);b.clear();if(err)break; it=nl+1;
        }
    }
    if(!err&&!b.empty())err=line(b);
    int status=0;gzerror(file,&status); int closed=gzclose(file);
    if(n<0||status<0||closed!=Z_OK)err="读取错误或 gzip 文件不完整，请重新下载。";
    if(!err && fasta && state && len) finish();
    else if(!err && state) err="文件在一条记录中间结束。";
    if(!err&&!s->reads)err="文件中没有读段。";
    if(err){snprintf(message,size,"第 %llu 行附近：%s",std::max<uint64_t>(1,row),err);return 1;}
    return 0;
}

#include <vector>
#include <stdexcept>
#include <unordered_map>
#include <memory>

namespace {
using namespace std;
struct Read {
    string head,seq,quality;
    string id()const {
        string name=head.substr(0,head.find_first_of(" \t"));
        if(suffix(name,"/1")||suffix(name,"/2")) name.resize(name.size()-2);
        return name;
    }
};
class Reader {
    gzFile f=nullptr;
    std::string nextHeader;
    char buf[65536];
    size_t at=0,n=0;
    bool line(string &s) {
        s.clear();
        do {
            if(at>=n) {
                int z=gzread(f,buf,sizeof(buf));at=0;
                if(z<=0) {n=0;
                    int code=0;gzerror(f,&code);
                    if(z<0 || code<0)throw runtime_error("gzip 文件损坏或已截断。");
                    if(s.empty())return false;
                    break;
                }
                n=size_t(z);
            }
            const char *nl=(const char*)memchr(buf+at,'\n',n-at);
            size_t length=nl?size_t(nl-buf)-at:n-at;
            if(s.size()+length>16*1024*1024)throw runtime_error("单行超过 16 MiB。");
            s.append(buf+at,length);at+=length;
            if(nl){at++;break;}
        }while(true);
        if(!s.empty() && s.back()=='\r')s.pop_back();
        return true;
    }
public:
    explicit Reader(const string &path){
        f=gzopen(path.c_str(),"rb");
        if(!f)throw runtime_error("无法读取 FASTQ。");
        if((suffix(path,".gz")||suffix(path,".GZ")) && gzdirect(f)){gzclose(f);f=nullptr;throw runtime_error("gzip 文件头无效。");}
    }
    ~Reader(){ if(f)gzclose(f); }
    int64_t position() const {return gzoffset(f);}
    bool fasta(Read& r) {
        std::string row;
        if(nextHeader.empty()){
            while(line(row)){
                if(row.compare(0,3,"\xEF\xBB\xBF")==0)row.erase(0,3);
                if(!row.empty()){nextHeader=row;break;}
            }
        }
        if(nextHeader.empty())return false;
        if(nextHeader.size()<2 || nextHeader[0]!='>')throw runtime_error("FASTA 标题无效。 / Invalid FASTA header.");
        r.head=nextHeader;nextHeader.clear();r.seq.clear();r.quality.clear();
        while(line(row)){
            if(!row.empty() && row.front()=='>'){nextHeader=row;break;}
            for(unsigned char ch:row){
                if(ch==' '||ch=='\t')continue;
                char c=ch>='a'&&ch<='z' ? ch-32:ch;
                if(!c||!strchr("ACGTUNRYSWKMBDHVX",c))throw runtime_error("FASTA 碱基无效。 / Invalid FASTA record.");
                r.seq+=c;
            }
            if(r.seq.size()>64*1024*1024)throw runtime_error("FASTA 记录超过 64 MiB。 / FASTA record exceeds 64 MiB.");
        }
        if(r.seq.empty())throw runtime_error("空 FASTA 记录。 / Empty FASTA record.");
        return true;
    }
    bool next(Read& r) {
        if(!line(r.head)) return false;
        string plus;
        if(r.head.compare(0,3,"\xEF\xBB\xBF")==0)r.head.erase(0,3);
        if(r.head.size()<2||r.head[0]!='@'||r.id().size()<2||r.head.find('\0')!=string::npos||!line(r.seq)||!line(plus)||plus.empty()||plus[0]!='+'||!line(r.quality)||r.seq.empty()||r.seq.size()!=r.quality.size())throw runtime_error("FASTQ 记录不完整或序列与质量值不等长。");
        static const array<bool,256> valid=[](){array<bool,256> v{};for(char c:string("ACGTUNRYSWKMBDHVX"))v[c]=true;return v;}();
        for(char& c:r.seq){if(c>='a' && c<='z') c-=32; if(!valid[(unsigned char)c]) throw runtime_error("含不支持的核酸序列字符。");}
        for(unsigned char c:r.quality)if(c<33||c>126)throw runtime_error("质量值超出 Phred+33 范围。");
        return true;
    }
};
class Output {
    vector<gzFile> writers;
    string prefix;
public:
    Output(int count,const char *path):writers(count,nullptr),prefix(path){}
    void put(int slot, const string& name, int mate,const Read& read) {
        if(prefix.empty())return;
        auto &stream=writers.at(slot);
        if(!stream){
            string path=prefix+"_"+name+"_R"+to_string(mate+1)+".fastq.gz";
            stream=gzopen(path.c_str(),"wb2");if(!stream)throw runtime_error("无法创建输出文件。");
        }
        for(auto *s:{&read.head,&read.seq,&read.quality}){
            if(gzwrite(stream,s->data(),unsigned(s->size()))!=int(s->size())||gzputc(stream,'\n')<0)throw runtime_error("写入失败，请检查剩余空间。");
            if(s==&read.seq && gzputs(stream,"+\n")<0)throw runtime_error("写入失败。");
        }
    }
    void finish(){for(auto &f:writers)if(f){int rc=gzclose(f);f=nullptr;if(rc!=Z_OK)throw runtime_error("压缩写入失败。");}}
    ~Output(){for(auto f:writers)if(f)gzclose(f);}
};
void collect(GSStats &s,const Read& r) {
    uint64_t len=r.seq.size();
    if(!s.reads) {
        s.first=len;s.composition=new uint64_t[5]();s.cycleQuality=new uint64_t[GS_LIMIT]();
        s.cycleBases=new uint64_t[GS_LIMIT]();s.lengths=new uint64_t[GS_LIMIT+2]();s.phred=new uint64_t[94]();
    }
    s.first=min(s.first,len);s.last=max(s.last,len);
    ++s.reads;s.bases+=len;s.lengths[min<uint64_t>(GS_LIMIT+1,len)]++;
    for(size_t i=0;i<len;i++) {
        char c=r.seq[i];
        s.composition[c=='A'?0:c=='C'?1:c=='G'?2:(c=='T'||c=='U')?3:4]++;
        if(r.quality.empty())continue;
        unsigned q=r.quality[i]-33;
        s.quality+=q;s.q20+=q>=20;s.q30+=q>=30;++s.phred[q];
        if(i<GS_LIMIT){s.cycleQuality[i]+=q;s.cycleBases[i]++;}
    }
}
}
extern "C" int gs_prepare(const char *a,const char *b,GSPlan plan,GSStats *groups,int capacity,GSFlow *flow,GSWatch watch,void *context,char *message,int size) {
    *flow={};
    try {
        Reader first(a);unique_ptr<Reader> second;
        if(*b)second=make_unique<Reader>(b);
        int mates=second?2:1;
        if(plan.bcMate<0||plan.bcMate>=mates||plan.rangeMate<0||plan.rangeMate>=mates||plan.offset<0)throw runtime_error("请选择正确的读端。");
        string codes=plan.barcodes,L=plan.left,R=plan.right;
        unordered_map<string,int> map;
        size_t width=0;
        for(size_t from=0;from<codes.size();) {
            size_t end=codes.find(',',from);
            string token=codes.substr(from,end-from);
            if(!width)width=token.size();
            if(token.size()!=width || !width || !map.emplace(token,int(map.size())).second)throw runtime_error("Barcode 需要等长且唯一。");
            if(end==string::npos)break;
            from=end+1;
        }
        int n=max(1,int(map.size()));
        if(n*mates>capacity||n>64)throw runtime_error("Barcode 数量超过上限。");
        Output out((n+4)*mates,plan.outDir);
        vector<unordered_map<string,uint64_t>> tally(plan.capture?n:0);
        size_t keyBytes=0,distinct=0;
        // The decision is per original record or pair, before trimming.
        static const array<double,94> probs=[](){array<double,94> v{};for(size_t q=0;q<v.size();q++)v[q]=pow(10.0,-double(q)/10.0);return v;}();
        auto passes=[&](const Read &r) {
            size_t qsum=0,low=0,other=0;
            double ee=0;
            if(r.seq.size()<size_t(plan.minLen)||(plan.maxLen&&r.seq.size()>size_t(plan.maxLen))) {++flow->byLength;return false;}
            for(unsigned char q:r.quality){qsum+=q-33;low+=q<53;if(plan.maxEE>0)ee+=probs[q-33];}
            for(char c:r.seq)other+=!(c=='A'||c=='C'||c=='G'||c=='T'||c=='U');
            if(other>size_t(plan.maxN)){++flow->byAmbiguity;return false;}
            if(qsum<r.quality.size()*plan.minMean){++flow->byMean;return false;}
            if(low*100>r.quality.size()*plan.maxLow){++flow->byLow;return false;}
            if(plan.maxEE>0&&ee>plan.maxEE+1e-10){++flow->byEE;return false;}
            return true;
        };
        vector<Complexity> samples(n*mates);
        Read read[2];
        while(true){
            if(plan.limit>0 && flow->records>=uint64_t(plan.limit))break;
            if((flow->records%2048)==0 && watch && watch(context,first.position()+(second?second->position():0),flow->records))return 2;
            bool ok=plan.fasta?first.fasta(read[0]):first.next(read[0]);
            if(second && ok!=second->next(read[1]))throw runtime_error("双端文件记录数不一致。");
            if(!ok)break;
            if(second && read[0].id()!=read[1].id())throw runtime_error("R1 / R2 的读段标识或顺序不一致。");
            if(plan.capture) for(int j=0;j<mates;j++){
                flow->inputBases+=read[j].quality.size();
                for(unsigned char q:read[j].quality)flow->inputQ30+=q>=63;
            }
            int slot=0;
            if(width){
                auto &s=read[plan.bcMate].seq;
                auto code=size_t(plan.offset)+width<=s.size()?map.find(s.substr(plan.offset,width)):map.end();
                if(code==map.end()){slot=n;flow->unknown++;}else slot=code->second;
            }
            if(slot<n && plan.qc && (!passes(read[0])||(second&&!passes(read[1])))){
                slot=n+3;flow->filtered++;
            }
            if(slot<n && (plan.start>0 || !L.empty())) {
                auto &r=read[plan.rangeMate];
                size_t from=0,to=0;
                if(plan.start>0){
                    from=size_t(plan.start-1);to=size_t(plan.end);
                    if(to<=from||to>r.seq.size())slot=n+1;
                } else {
                    auto l=r.seq.find(L);
                    if(l==string::npos)slot=n+1;
                    else {
                        from=l+L.size();to=r.seq.find(R,from);
                        if(to==string::npos||to==from)slot=n+1;
                        else if(r.seq.find(L,l+1)<to||r.seq.find(R,to+1)!=string::npos)slot=n+2;
                    }
                }
                if(slot==n+1)flow->missing++;
                else if(slot==n+2)flow->ambiguous++;
                else {r.seq=r.seq.substr(from,to-from);if(!r.quality.empty())r.quality=r.quality.substr(from,to-from);}
            }
            if(slot<n && plan.capture && !plan.limit){
                auto &seq=read[plan.rangeMate].seq;
                auto &count=tally.at(slot)[seq];
                if(!count++){
                    ++distinct;keyBytes+=seq.size();
                    if(distinct>1000000||keyBytes>64*1024*1024)
                        throw runtime_error("单组不同序列超过 100 万条或 64 MiB，请拆分输入。 / Over 1M distinct regions or 64 MiB per group. Split inputs.");
                }
            }
            ++flow->records;
            for(int j=0;j<mates;j++){
                if(slot<n){
                    size_t index=slot*mates+j;
                    if(groups[index].uniqueSample<sampleSize){
                        for(unsigned char c:read[j].seq)samples[index].add(c);
                        samples[index].finish(groups[index]);
                    }
                    collect(groups[index],read[j]);
                }
                if(*plan.outDir)out.put(slot*mates+j,slot==n?"unassigned":slot==n+1?"missing":slot==n+2?"ambiguous":slot==n+3?"low_quality":"S"+to_string(slot+1),j,read[j]);
            }
        }
        out.finish();
        for(size_t j=0;j<tally.size();j++){
            if(tally[j].empty())continue;
            string text;
            for(auto &kv:tally[j]){
                text.append(kv.first);text+='\t';text.append(to_string(kv.second));text+='\n';
            }
            auto &ptr=groups[j*mates+plan.rangeMate].tally;
            ptr=new char[text.size()+1];
            memcpy(ptr,text.c_str(),text.size()+1);
        }
        if(!flow->records)throw runtime_error("文件中没有读段。");
        return 0;
    } catch(const exception& e) { snprintf(message,size,"记录 %llu 附近：%s",flow->records+1,e.what());return 1;}
}
