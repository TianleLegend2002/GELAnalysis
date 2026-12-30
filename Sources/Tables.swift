import Foundation
import zlib

struct Issue: LocalizedError {
    let message:String
    init(_ message: String) {self.message=message}
    var errorDescription:String? { message }
}
extension String {
    var trim:String {trimmingCharacters(in:.whitespacesAndNewlines)}
    var key:String {trim.lowercased().replacingOccurrences(of:"_",with:"").replacingOccurrences(of:" ",with:"")}
}

// UTF-8 CSV/TSV reader. Quoted fields can contain separators, newlines and escaped quotes.
struct TableReader {
    typealias Emit = ([String]) throws -> Void
    static func rows(_ url:URL, _ emit:@escaping Emit) throws {
        if url.pathExtension.lowercased()=="xlsx" {
            let book = try SheetZip(url)
            let parser = SheetParser(emit)
            if let strings=try book.part("xl/sharedStrings.xml") {try parser.parse(strings,strings:true)}
            guard let sheet=try book.part("xl/worksheets/sheet1.xml") else { throw Issue("找不到 sheet1.xml，请将首张表另存为 UTF-8 CSV。") }
            try parser.parse(sheet,strings:false)
            return
        }
        let delim:UInt8=url.pathExtension.lowercased()=="tsv" ? 9 : 44
        let handle=try FileHandle(forReadingFrom:url)
        defer {try? handle.close()}
        var quoted=false, closed=false, field=[UInt8](), fields=[String](), skipLF=false, first=true, rowSize=0
        func endField() throws {
            guard let s=String(bytes:field,encoding:.utf8) else { throw Issue("表格编码无法识别，请另存为 UTF-8 CSV。") }
            fields.append(s.trim); field.removeAll(keepingCapacity:true); closed=false
            if fields.count>1024 {throw Issue("表格超过 1024 列。")}
        }
        func endLine() throws {
            try endField()
            if fields.contains(where:{!$0.isEmpty}) {try emit(fields)}
            fields.removeAll(keepingCapacity:true); rowSize=0
        }
        while let data=try handle.read(upToCount:262144), !data.isEmpty {
            let bom=first && data.starts(with:[239,187,191])
            first=false
            for c in data.dropFirst(bom ? 3 : 0) {
                if skipLF { skipLF=false; if c==10 { continue } }
                rowSize+=1
                if rowSize>4194304 { throw Issue("表格单行超过 4 MiB。") }
                if quoted {
                    if c==34 {quoted=false;closed=true} else {field.append(c)}
                } else if c==delim {try endField()}
                else if c==10 || c==13 { try endLine(); skipLF=c==13 }
                else if c==34 && closed {field.append(34);quoted=true;closed=false}
                else if c==34 && field.isEmpty {quoted=true}
                else if closed {if c != 32 {throw Issue("CSV 引号后的分隔符无效。")}}
                else {field.append(c)}
            }
        }
        if quoted {throw Issue("CSV 引号未闭合。")}
        if !fields.isEmpty || !field.isEmpty || closed {try endLine()}
    }
}

// Read only the two relevant XML parts in memory, never extract a workbook onto disk.
private struct SheetZip {
    let data:Data
    init(_ url:URL)throws {
        guard let size=try url.resourceValues(forKeys:[.fileSizeKey]).fileSize, size<=32*1024*1024 else {throw Issue("Excel 表格超过 32 MiB，请另存为 CSV。")}
        data=try Data(contentsOf:url)
    }
    func part(_ name:String)throws ->Data? {
        let bad=Issue("Excel 文件损坏、加密或格式不受支持，请改用 UTF-8 CSV。")
        let d=data
        guard d.count>22 else {throw bad}
        func number(_ i:Int,_ n:Int=2) ->Int {
            guard i>=0 && i+n<=d.count else {return -1}
            var r=0; for k in 0..<n { r |= Int(d[i+k]) << (8*k) }; return r
        }
        guard let e=stride(from:d.count-22,through:max(0,d.count-65557),by:-1).first(where:{ number($0,4)==0x06054b50 && $0+22+number($0+20)==d.count }) else {throw bad}
        var p=number(e+16,4)
        for _ in 0..<number(e+10) {
            guard p>=0,p+46<=d.count,number(p,4)==0x02014b50 else {throw bad}
            let n=number(p+28), offset=number(p+42,4)
            guard p+46+n<=d.count else {throw bad}
            if String(data:d[p+46..<p+46+n],encoding:.utf8)==name {
                let count=number(p+20,4),expected=number(p+24,4)
                guard expected>0,expected<=64*1024*1024, count>0,offset+30<=d.count, number(offset,4)==0x04034b50,number(p+8)&1==0 else {throw bad}
                let start=offset+30+number(offset+26)+number(offset+28)
                guard start+count<=d.count else {throw bad}
                let slice=d[start..<start+count]
                var result:Data
                switch number(p+10) {
                case 0: guard expected==count else {throw bad}; result=Data(slice)
                case 8:
                    result=Data(count:expected)
                    let valid=result.withUnsafeMutableBytes{ (out:UnsafeMutableRawBufferPointer) in
                        slice.withUnsafeBytes{ (input:UnsafeRawBufferPointer) in
                            gs_inflate(input.bindMemory(to:UInt8.self).baseAddress,Int32(count),out.bindMemory(to:UInt8.self).baseAddress,Int32(expected))
                        }
                    }
                    if valid==0 { throw bad }
                default: throw bad
                }
                let checksum=result.withUnsafeBytes{crc32(0,$0.bindMemory(to:UInt8.self).baseAddress,UInt32(expected))}
                guard checksum==number(p+16,4) else {throw bad}
                return result
            }
            p+=46+n+number(p+30)+number(p+32)
        }
        return nil
    }
}
private final class SheetParser:NSObject, XMLParserDelegate {
    let emit:TableReader.Emit
    var strings=[String](),fields=[String](),text="",kind="",active=false,isList=false,error:Error?
    init(_ emit:@escaping TableReader.Emit){self.emit=emit}
    func parse(_ data:Data,strings:Bool)throws {
        isList=strings
        guard let raw=String(data:data,encoding:.utf8),!raw.contains("<!DOCTYPE"),!raw.contains("<!ENTITY") else {throw Issue("无法读取工作表 XML。")}
        let parser=XMLParser(data:data)
        parser.delegate=self;parser.shouldResolveExternalEntities=false;parser.shouldProcessNamespaces=true
        if !parser.parse() {throw error ?? Issue("工作表 XML 有误，请另存为 CSV。")}
        if let error {throw error}
    }
    func parser(_ p: XMLParser,didStartElement e:String,namespaceURI:String?,qualifiedName:String?,attributes a:[String:String]) {
        if e=="si" {text=""}
        if e=="row" {fields=[]}
        if e=="c" {
            var column=0
            for c in (a["r"] ?? "").utf8 {
                guard c>=65,c<=90 else {break}
                column=26*column+Int(c)-64
                if column>1024 {error=Issue("Excel 超过 1024 列。");p.abortParsing();return}
            }
            while fields.count+1<column {fields.append("")}
            kind=a["t"] ?? ""; text=""
        }
        if e=="v" || e=="t" {active=true}
    }
    func parser(_ p:XMLParser,foundCharacters s:String){if active{text+=s}}
    func parser(_ p: XMLParser,didEndElement e:String,namespaceURI:String?,qualifiedName:String?) {
        if e=="v" || e=="t"{active=false}
        if isList {if e=="si"{strings.append(text.trim)};return}
        if e=="c" {
            if kind=="s" {
                guard let i=Int(text),strings.indices.contains(i) else {error=Issue("Excel 字符串索引无效。");p.abortParsing();return}
                fields.append(strings[i])
            } else {fields.append(text.trim)}
        }
        if e=="row",fields.contains(where:{!$0.isEmpty}){do{try emit(fields)}catch{self.error=error;p.abortParsing()}}
    }
}
