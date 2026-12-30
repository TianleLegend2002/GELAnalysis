'use strict'
function manualCatalog(){
 const win=!!window.desktop,mod=win?'Ctrl+':'⌘'
 const p=(z,e)=>'<p>'+esc(t(z,e))+'</p>'
 const h=(z,e)=>'<h2>'+esc(t(z,e))+'</h2>'
 const mono=s=>'<pre><code>'+esc(s)+'</code></pre>'
 const steps=xs=>'<ol>'+xs.map(x=>'<li>'+esc(t(...x))+'</li>').join('')+'</ol>'
 const fig=(k,z,e)=>screenShot(k,t(z,e))
 const rows=(heads,xs)=>`<div class="guideTable">${table(heads.map(esc),xs.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>'))}</div>`
 const list=xs=>'<dl>'+xs.map(([key,z,e])=>'<div><dt>'+esc(key)+'</dt><dd>'+esc(t(z,e))+'</dd></div>').join('')+'</dl>'
 const link=(v,z,e)=>btn('manualTopic','',t(z,e)+' '+icon('right',13),'guideNext',v)
 const run=(v,z,e,ic='')=>bookState.inDialog?'':btn('guideAction',ic,t(z,e),ic==='play'?'btn primary':'btn compact',v)
 const action=(...a)=>a.join('')?' <div class="guideActions">'+a.join('')+'</div>':''
 const refs=(title,items)=>'<h2>'+esc(title)+'</h2>'+items.map(([author,doi,z,e])=>`<div class="litRow"><div><strong>${esc(author)}</strong><p>${esc(t(z,e))}</p></div>${btn('paperDOI','',esc(doi)+' ↗','textbtn',doi)}</div>`).join('')
 return [
 ['start',t('快速开始','Quick start'),t('首次打开默认使用英文。点右上角的「中文」，跟着橙框练习看图和导出。无需准备文件。','The app starts in English. Follow the highlights to read a chart and try an export. No files are needed.'),
 h('跟着橙框走一遍','Follow the highlights')+
 p('点左侧「多样本分析」，再点右上角「载入示例」。44 个样本共分成 11 组。引导单独使用示例，退出后回到原页面。','Click Count matrices, then Load example at the top right. The 44 built-in samples form 11 series. The tour uses its own copy and returns you to your original screen.')+
 fig('tour-first','点橙框或「下一步」继续。点「跳过引导」或按 Esc 退出。','Click the highlighted control or Next. Choose Skip tour or press Esc to exit.')+
 h('看懂最高点，再导出','Read the peak and try exporting')+
 p('点折线上最高的蓝点，也可以选 R3。第 3 轮的前十项占比为 67.99%。点「导出」，在「全部样本」下选「Excel 工作簿与当前图形」。','Click the highest blue point or choose R3. Its top-ten share is 67.99%. Click Export, then choose Excel with current chart under All samples.')+
 fig('tour-read','点图中蓝点或红框里的轮次。选错时可再试。','Select a blue point or a round inside the red box. You can try again.')+
 p('练习结束时可点「另存示例 Excel…」，选好位置再保存。返回工作区不会自动保存文件。引导只自动显示一次。重看请点「帮助 → 新手引导」，也可点操作手册右上角的「新手引导」。','Choose Save sample Excel… and confirm a location to save a workbook. Returning to the workspace writes no file. The tour opens automatically only once. Replay it from Help → Guided tour or the top of the Manual.')+
 h('检查另一份预处理示例','Check the separate preprocessing example')+
 action(run('fixture','载入预处理示例','Load example','play'),run('examples','查看示例文件','Example folder','folder'))+
 steps([
 ['点击「载入预处理示例」。GELAnalysis 会填入 Test.fastq、barcodes.csv 和 Mock-library.dna。','Click Load example. GELAnalysis fills in Test.fastq, barcodes.csv and Mock-library.dna.'],
 ['打开「定位与解码」。核对已选中的 Variable region，保留默认设置，点「预览匹配」。','Open Decoding. Check that Variable region is selected. Keep the defaults and click Preview.'],
 ['预览中应有 3 条保留记录。点「开始分析」，再到「单轮分析 → 过滤明细」核对完整结果。','Expect three retained records. Click Analyze. Open Single round → Processing to verify the final totals.']
 ])+fig('preview','示例预览。红框标出保留数和开始分析的位置。','Example preview. Check the retained count, then run the analysis.')+
 h('这一步的结果应如何核对','What the counts should show')+
 rows([t('输入','Input'),'Test-A','Test-B',t('未分配','Unassigned'),t('未定位','Missing'),t('多重边界','Ambiguous')],[[6,2,1,1,1,1]])+
 p('两组共有 3 条读段通过处理，每条截取后为 6 bp。默认翻译得到 2 种多肽，计数分别为 2 和 1。预览只检查首个文件或第一对文件的前 2,000 条记录，也不会写出 FASTQ。','Three reads remain, each 6 bp after extraction. The default translation gives two peptides with counts of 2 and 1. Preview checks at most 2,000 records from the first file or pair and writes no FASTQ.')+
 h('换成自己的文件','Use your data')+p('用「新建分析」设置文库、条码和区间。若直接拖到主窗口，默认执行整条读段质控。偏好设置里可以关闭自动开始。','Start with New analysis for library, barcode and region settings. Dropping files on the main window starts whole-read QC by default. This shortcut can be disabled in Settings.')+
 action(run('new','新建分析','New analysis','plus'),run('sampleCSV','下载样本表模板','Save sample sheet','down'))+
 link('files','按文库类型选择输入文件','Choose files for your library')+
 fig('new','选定文库类型后，测序文件拖入虚线区。','Choose the platform and drop reads inside the dashed outline.')+
 h('切换语言、外观和查看帮助','Language, appearance and help')+
 p('右上角的地球按钮显示可切换的语言。点「中文」或「EN」切换。点月亮切换到深色，点太阳恢复浅色。下次打开会沿用你的选择。要跟随系统，请打开「偏好设置 → 外观」。','Click 中文 or EN next to the globe at the top right. Use the moon for dark mode and the sun for light mode. Both choices are remembered. To match your system, open Settings → Appearance.')+
 fig('help','左侧红框中的问号打开当前页帮助。右侧红框中的两个按钮切换语言和外观。','The question mark opens page help. The buttons in the right outline switch language and appearance.')+
 p('在「新建分析」里，点左下角的「操作手册」或按 F1，手册会跟随当前分区。点截图可放大，按 Esc 逐层返回。关闭手册后，已选文件和填写的内容都在。','In New analysis, click Manual at the lower left or press F1 for the current section. Select a screenshot to enlarge it. Press Esc once per layer to return to your files and settings.')+
 p('找某个设置时，在左侧输入关键词，选择章节即可定位到高亮文字。按 Enter 或 Shift + Enter 可在本章的匹配项间切换。','Type a term in the manual index and select a chapter to highlight matches. In the search field, Enter and Shift + Enter move through occurrences.')+
 p('侧栏底部显示软件版权标识。查看版本和署名，在 Mac 点「GELAnalysis → 关于 GELAnalysis」，在 Windows 点「帮助 → 关于 GELAnalysis」。','The copyright notice appears at the bottom of the sidebar. For version and copyright details, choose GELAnalysis → About GELAnalysis on Mac or Help → About GELAnalysis on Windows.')+
 h('键盘操作','Keyboard shortcuts')+
 rows([t('快捷键','Shortcut'),t('操作','Action')],[[mod+'N',t('新建分析','New analysis')],[mod+'O',t('选择数据文件','Browse for files')],[mod+'L',t('打开本地项目','Open local projects')],[mod+'E',t('导出结果','Export results')],[mod+'P',win?t('保存 PDF','Save PDF'):t('打印或保存 PDF','Print or save PDF')],[mod+',',t('偏好设置','Settings')],[mod+'F',t('查找章节或项目','Find a chapter or project')],[mod+'1–8',t('按侧栏顺序切换工作区','Switch workspace in sidebar order')],[mod+'1–4',t('新建分析时跳到对应分区','Jump to a section in New analysis')],['← / →',t('切换当前按钮组中的选项','Switch options in a focused group')],['F1',t('当前页帮助','Help for the current page')],['Esc',t('逐层返回','Close the topmost panel')]])],
 ['files',t('文库与文件','Libraries & files'),t('先确定每条读段代表什么，再选择文库技术和内容。文件格式、读端和编码规则分别设置。','Choose what each read represents. The file format, read end and decoding rule are separate choices.'),
 fig('files','上框填写项目、轮次和前 N 位，下框核对文件。','Enter the project, round and Top N above. Check the selected files below.')+
 p('Mac 点「选择文件」可选文件或文件夹。Windows 导入目录时点「选择文件夹」。','On Mac, Browse accepts files or a folder. On Windows, use Choose folder to import a directory.')+
 h('撤销移除与继续编辑','Undo removal and keep editing')+
 p('点文件名右侧的 × 移除一项，已选多项时可点「清空」。原文件保留。点「撤销移除」可逐次恢复最近 12 次操作。添加文件、放弃设置或完成分析后，撤销记录清空。','Use × next to a filename to remove one item. Clear removes the entire selection. The originals stay on disk. Undo removal restores up to 12 changes, one at a time. Adding files, discarding the setup or finishing the analysis clears this history.')+
 fig('undo','即使已移除最后一个文件，也可以在选择区下方撤销。','Undo removal is available below the file picker even after removing the last file.')+
 p('修改过设置或已选文件时，点关闭、按 Esc 或从窗口顶部进入「轮间比较」，都会先询问是否放弃。「继续编辑」回到原处，「放弃」清除这次设置。关闭应用窗口或退出时，也会询问是否放弃设置或停止当前任务。退出后未提交的设置不会保留。','If files or settings have changed, closing the setup, pressing Esc or opening Compare rounds asks for confirmation. Keep editing restores the form. Discard clears it. Closing the window or quitting also asks before discarding a setup or stopping a running task. Unsaved settings are lost on exit.')+
 h('选择单轮分析','Choose Single round')+
 list([
 ['Phage / Yeast','上传测序读段。已截取时选「整条序列」，否则输入两侧固定序列、读段坐标，或在第 3 区单独载入建库模板。','Add reads. Use Whole read for pre-trimmed sequences, enter flanks or read coordinates, or load a template separately in Decoding.'],
 ['mRNA / RaPID','只需要测序文件。若使用非标准编码，打开密码子表，填写该文库的重编码。','Add sequencing reads only. For a reprogrammed library, open the codon table to enter its assignments.'],
 [t('DEL 多肽','DEL peptide'),'除测序文件外，需要把 DNA 片段映射到氨基酸。可在第 3 区粘贴或导入映射表。','Add reads and a DNA-to-residue dictionary. Paste or import the dictionary under Decoding.'],
 [t('DEL 小分子','DEL molecule'),'选择整段编码查表，或提供每个循环的模块结构和连接规则。','Use whole-tag structure lookup, or supply module structures by cycle with a joining rule.'],
 [t('其他平台','Other platforms'),'cDNA、核糖体展示、抗体、蛋白、DMS 等可选密码子翻译或核酸计数。SELEX 默认按核酸统计。请按实际编码选择。','cDNA, ribosome display, antibodies, proteins and DMS can use codon translation or raw nucleotide counts. SELEX defaults to nucleotides. Match the actual encoding.']
 ])+
 p('Top N 只改变展示数量，聚类仍覆盖全部有效序列。轮次名称可写 R1、R2，项目名称用于本地查找。','Top N sets how many results are shown. Clustering still uses all valid sequences. Use round labels such as R1 and R2 and descriptive project names.')+
 p('DMS 是测量变体效应的实验与分析方法。它可以使用编码文库。这里的 DMS / MAVE 选项用于整理观测计数，效应评分还需结合对照、重复和实验设计。','Deep mutational scanning (DMS) measures variant effects and can use an encoded library. The DMS / MAVE option here summarizes counts. Effect scoring requires the experimental design, controls and replicates.')+
 h('读段与配对','Read formats and paired files')+
 p('支持四行式 FASTQ / FQ（Phred+33）和多行核酸 FASTA / FA / FNA，均可用 gzip 压缩。FASTA 没有 Q 值。暂不读取 BCL、BAM、CRAM、Phred+64 或超过 16 MiB 的单行。文件夹只读取顶层。','Use four-line FASTQ / FQ with Phred+33 or multiline nucleotide FASTA / FA / FNA. Both support gzip. FASTA has no Phred scores. BCL, BAM, CRAM, Phred+64 and lines over 16 MiB are unsupported. Folder import reads the top level only.')+
 p('成对选择同目录的 R1、R2，例如 Lib-01_R1_001.fastq.gz 与 Lib-01_R2_001.fastq.gz。文件名只应在读端标记上不同。双端预处理逐对核对标题首段和顺序，忽略末尾 /1 和 /2。应用不拼接两个读端。只有一个文件时选「R1 或单端」。','Select R1 and R2 together from the same folder. For example, Lib-01_R1_001.fastq.gz and Lib-01_R2_001.fastq.gz differ only by mate. Processing checks the first token in each paired header in order, ignoring trailing /1 or /2. Mates are not merged. For one file choose R1 or single.')+
 h('样本表和计数表分别使用','Sample sheets and count tables')+mono('file,sample,group,round,replicate,tech,molecule,note\nLib-01_R1_001.fastq.gz,Lib-01,A,R1,1,Phage Display,Peptide,')+
 p('样本表与读段一起选。file 列填完整文件名，每个文件一行。双端的 sample 和分组一致。也可以用 sample 匹配推断的样本名或拆分后的样本名。非空单元格优先于项目设置。','Select metadata alongside the reads. Put the full filename in file, one row per file. Both mates share sample and group. A sample column can also match inferred or demultiplexed names. Populated cells take precedence over project settings.')+
 p('已有计数表请切换「仅质控 / 计数表」。长表含 count，可加 sample、category、group，每行是一次非负整数观测。宽表首列用 id，之后每列为一个样本。同名行不自动归并，汇总表无法还原原始读段。','Choose QC / count tables for existing counts. Long tables require a nonnegative integer count per observation. Optional columns include sample, category and group. In a wide table use id followed by one column per sample. Duplicate IDs stay separate. Summary counts cannot recover original reads.')+
 action(run('sampleCSV','下载样本表模板','Save sample sheet','down'))],
 ['qc',t('条码与质控','Barcode & QC'),t('处理顺序为条码分组、原始读段质控、截取区间、解码。过滤记录可在单轮页逐项核对。','Reads are assigned to samples, checked for quality, cropped and then decoded. Check the losses under Processing.'),
 h('何时需要 Barcode','When to use a barcode')+
 p('只有同一 FASTQ 文件混有多个样本、且样本条码嵌在读段内时才开启。已经拆分的文件直接跳过。条码栏为空也会跳过。这项设置和 DEL 模块标签分开处理。','Enable this only for multiplexed FASTQ with inline sample barcodes. Leave it off for demultiplexed files. An empty barcode list skips the step. DEL module tags are decoded separately.')+
 fig('quality','上框为拆分开关，下框为质控预设和阈值。','Barcode switch above, QC preset and editable thresholds below.')+
 mono('sample,barcode\nTest-A,CAAT\nTest-B,TCGA')+
 p('选择条码所在读端。条码首位从原始读段第 1 位开始计。支持 1–64 条等长、互不重复的 A/C/G/T 条码，样本名也应唯一。匹配不区分大小写，只接受精确命中。未匹配归入 unassigned。拆分不会自动去掉条码，需要在可变区设置中排除它。','Choose the mate and a one-based start on the original read. Use 1–64 unique, equal-length A/C/G/T barcodes with unique sample names. Matching is exact and case-insensitive. Missing matches are unassigned. Assignment leaves barcode bases intact. Exclude them from the region if needed.')+
 h('预设和阈值','Presets and thresholds')+
 rows([t('预设','Preset'),t('平均 Q 下限','Min mean Q'),t('Q < 20 上限','Max Q < 20'),t('模糊碱基上限','Max ambiguous'),t('EE 上限','Max EE')],[[t('宽松','Relaxed'),15,'60%',2,'—'],[t('均衡','Balanced'),20,'40%',0,'—'],[t('严格','Strict'),25,'10%',0,1],[t('预期错误数','Expected errors'),0,'100%',0,1],[t('关闭','Off'),'—','—','—','—']])+
 p('这些数值是软件起始设置，不代表通用合格线。改动任一阈值即为自定义。最短、最长读长在截取前判断，0 表示该项不限制。EE 是各碱基出错概率之和，计算式为 Σ 10⁻⁽Q/10⁾。最大 EE 为 0 时关闭此项。','These software defaults are starting points, not universal acceptance criteria. Edit any threshold for a custom preset. Length limits apply before cropping. A zero length bound disables that bound. Expected errors equal Σ 10⁻⁽Q/10⁾ across bases. A maximum EE of 0 disables this rule.')+
 p('双端中任一端失败则整对剔除，按读端顺序只记首个失败原因。每端依次检查长度、模糊碱基、平均 Q、低质量占比和 EE。FASTA 只检查长度和模糊碱基，不能按行内条码拆分或另存为 FASTQ。','A failing mate excludes its pair. Only the first failure is counted, in mate order. Each mate is checked for length, ambiguity, mean Q, low-Q fraction, then EE. FASTA uses length and ambiguity only and cannot be split by inline barcode or saved as FASTQ.')+
 link('round','解读过滤明细和 Q30','Read processing totals and Q30')],


 ['region',t('可变区与模板','Region & template'),t('先选统计读端。位置的参照物可能是读段，也可能是模板。预览能帮助确认选中的区域是否在数据中出现。','Select the read to count. Template coordinates and read coordinates have different origins. Preview checks whether the expected region occurs in your data.'),
 list([
 [t('整条序列','Whole read'),'已去除接头和条码、文件中只包含待统计编码时使用。每个读段对只取所选读端计一次。','Use this for files already containing only the region to count. Each read pair contributes its selected mate once.'],
 [t('起止固定序列','Flanks'),'输入位于可变区外的左、右固定序列，各 6–500 个 A/C/G/T。仅保留中间的非空区间，两侧均排除。','Enter the two constant sequences outside the variable region, each 6–500 A/C/G/T bases. Only the nonempty region between them is retained.'],
 [t('手动坐标','Coordinates'),'从原始读段第 1 位开始计数，两端都保留。例如 5–10 共保留 6 个碱基。长度不够记为未定位。','Enter one-based inclusive positions on the original read. Positions 5–10 yield six bases. A read shorter than the end position is missing.']
 ])+
 h('用 SnapGene 模板定位','Locate a region with SnapGene')+
 steps([
 ['文库技术选择噬菌体展示或酵母展示。打开「定位与解码 → 模板自动识别」，载入一个 .dna 文件。也可用单条 FASTA 或 TXT。','Select Phage Display or Yeast Display. Open Decoding → Template and load a .dna file. A single FASTA or text sequence also works.'],
 ['核对候选注释、链方向和保留区间。只有一个明确标记的候选区时会自动选中。模板上的 13–18 指的是模板位置。','Check the annotation, strand and retained region. One clearly marked candidate is selected automatically. Positions such as 13–18 in the list refer to the template.'],
 ['候选较多时，可写明注释名称、长度等，再点「本地识别」。如果建议不明确，请手动选择。最后点「预览匹配」。','If several candidates appear, enter a feature name or length and choose Local match. Select a feature yourself if needed. Finish with Preview.']
 ])+
 fig('template','上框选择模板方式。下框显示候选注释和不计入区间的两侧序列。','Choose Template, then check the feature and both excluded flanks.')+
 p('程序读取拓扑与单段注释，优先识别可变区、插入区注释和连续的简并字符。取区间两侧各 6–12 个明确碱基，在所选读端正向精确查找。环形模板可跨原点取边界。反链特征只作提示，不自动反向互补。','The reader uses topology and contiguous annotations, prioritizing variable or insert labels and runs of degenerate bases. It derives 6–12 unambiguous bases on each side for exact forward matching. Circular flanks can span the origin. Reverse features are flagged without reverse complementation.')+
 p('未找到非空区间记为未定位，存在多个可解释区间时记为多重边界。没有注释或可识别简并区、分段注释或两侧序列过短时，改用固定序列或读段坐标。','No nonempty interval is counted as missing. Multiple possible intervals are ambiguous. Use flanks or read positions for unannotated, segmented or insufficiently flanked templates.')+
 link('privacy','本地识别、API 与联网核对的区别','Local matching, API and web review')],
 ['code',t('密码子与翻译','Translation'),t('密码子翻译针对截取后的核酸区间。若标签按自定义词典编码，请转到 DEL 映射。','Codon translation operates on the extracted region. For dictionary-encoded tags, see DEL mapping.'),
 h('确定如何读取','Set the reading frame')+
 steps([
 ['「文库内容」选多肽。阅读框 +1 从区间首个碱基开始，+2、+3 依次跳过前 1、2 个碱基。','Choose Peptide. Frame +1 begins at the first extracted base. Frames +2 and +3 skip one and two bases, respectively.'],
 ['展开「标准密码子表与自定义重编码」，检查默认的 64 个密码子。mRNA、RaPID 的特殊编码应按实际文库记录填写。','Open Standard code & custom assignments to inspect all 64 codons. Enter actual assignments for reprogrammed mRNA or RaPID libraries.'],
 ['自定义规则每行一条，形式为 CODON=单字母 或 CODON=[标签]。相同密码子不可重复。U 视作 T，方括号内的残基按一个位置统计。','Use one CODON=letter or CODON=[label] per line. Each codon can appear once. U is treated as T. A bracketed residue counts as a single position.']
 ])+
 h('终止与不完整密码子','Stops and partial codons')+
 list([
 [t('仅移除末端','Strip terminal'),'最后一个完整密码子为终止时去掉它，内部出现终止则剔除整条。','Remove the final stop codon. Reject records containing an internal stop.'],
 [t('含终止则剔除','Reject any'),'出现终止密码子就剔除。','Discard a record containing any stop.'],
 [t('截至首个终止','Truncate'),'只保留第一个终止前的残基。若没有完整残基，归为过短。','Keep residues before the first stop. A result with no complete residues is counted as too short.'],
 [t('保留 *','Keep *'),'保留星号并继续翻译后续密码子。','Retain the asterisk and continue translating.']
 ])+
 p('默认剔除末尾有 1 或 2 个多余碱基的记录。也可选择忽略末尾余数。无法翻译的密码子单独列入过滤明细。软件只显示提供的线性编码，不推断环化、二硫键配对、非天然残基身份或蛋白折叠。','By default a trailing one or two bases excludes the record. Choose Ignore trailing bases to drop only that remainder. Unknown codons are reported separately. GELAnalysis displays encoded linear sequences. Cyclization, disulfide pairing, noncanonical identities and folding require additional information.')+
 link('del','DNA 标签与氨基酸的自定义映射','DNA-to-residue dictionaries')],
 ['del',t('DEL 映射','DEL mapping'),t('先选 DEL 文库内容，再把读段里的 DNA 编码对应到残基、模块或完整分子。映射表和样本表应分别导入。','Choose a DEL content type, then map DNA tags to residues, modules or whole molecules. Import the dictionary separately from sample metadata.'),
 h('选择映射方式','Choose the dictionary')+
 list([
 [t('多肽','Peptide'),'在第 3 区粘贴 dna,aa 两列，或加入首列 cycle。支持单字母、常见三字母缩写、中英文名称和方括号内自定义标记。直接按标签拼接残基。','Paste dna,aa with an optional first column cycle under Decoding. Supply single letters, common three-letter codes, standard names or bracketed labels. The tags directly specify residues.'],
 [t('小分子','Small molecule'),'完整分子使用 dna,smiles，连接规则选「整段 DNA → SMILES」。分模块记录时可用 cycle,dna,smiles 指定编码循环，并按建库记录选择连接方式。','For full molecules use dna,smiles and Whole DNA tag → SMILES. For modules, use cycle,dna,smiles to identify encoding cycles and choose the rule from your library record.']
 ])+
 mono('cycle,dna,aa\n1,GCT,Ala\n1,GGT,Gly\n2,TCT,Ser')+
 p('这是三行模拟映射。按循环录入时编号从 1 开始且连续，所有行都要填。相同循环中 DNA 不能重复。循环列全部省略时，同一张词典会被重复使用。逐段读取时，一个标签不能是另一个标签的前缀。','This is a three-row example. Use consecutive cycles starting at 1 and fill the entire column. Each tag must be unique within its cycle. Omit the column entirely to reuse the same dictionary. In sequential decoding, no tag may be a prefix of another in its cycle.')+
 fig('mapping','在上框导入表格或打开绘图器，也可以在下框手动粘贴。','Import a table or open the editor above. Paste mappings in the text field below.')+
 h('导入并复核 Excel 表','Review a workbook')+
 steps([
 ['点「导入映射表」，选择 UTF-8 CSV、TSV 或 XLSX。核对循环、DNA、值三列以及首行是否是标题。','Choose Import table for UTF-8 CSV, TSV or XLSX. Check the cycle, DNA, value and header-row settings.'],
 ['默认在本机按表头和数据格式识别列。API 可根据表头建议列号，最终以你确认的列为准。','Local rules inspect headers and field formats. An optional API request can suggest column numbers from headings. Review the selected columns.'],
 ['表里有结构图片时，核对图片所在行的 DNA。逐行打开结构编辑器，载入原始文件、手动绘制或确认使用 API 识图。','For a structure image, verify the corresponding DNA row. Open the editor to load the source file, draw manually, or confirm recognition through the API.'],
 ['点「应用映射」，再点「核对映射」。检查预览的残基或结构。缺失、重复和前缀冲突都应先修正。','Apply mapping, then Validate. Inspect the preview. Resolve missing entries, duplicates and prefix conflicts before analysis.']
 ])+
 fig('dictionary','导入 Tags-Structures.xlsx 后，先核对 DNA 和 SMILES 的列号，再检查结构图是否对应同一行。','After opening Tags-Structures.xlsx, check the DNA and SMILES columns and the image anchored to each row.')+
 p('单击表格里的 DNA 或映射值可直接修改。空值会标出。先选好列再编辑，重新指定列会清除临时改动。应用后原文件保持不变。','Edit DNA and values directly in the review table. Blank cells are marked. Select the columns first, since changing them resets temporary edits. Applying the table leaves the source file intact.')+
 p('Excel 读取第一张表的缓存值及支持的内嵌图片。浮动图按锚点所在行关联。跨行图、不支持的 OLE 对象和外链图可能无法识别，建议改用 SMILES 或单个结构文件。图片不会自动上传。','Excel import uses stored values and supported embedded images from the first sheet. Floating drawings follow their anchor row. Spanning images, unsupported OLE objects and links may not import. Prefer SMILES or individual structure files. Images are never uploaded automatically.')+
 link('chem','绘图、手性与连接规则','Drawing, stereochemistry and joining rules')],


 ['chem',t('结构绘制与连接','Chemical structures'),t('在小分子 DEL 的「绘制 / 导入结构」中维护单个 DNA 标签。每次确认前检查原子、键级、手性和电荷。','Use Draw / import to edit one tag at a time in a small-molecule DEL. Check atoms, bond orders, stereochemistry and charges before confirming.'),
 fig('editor','上框可打开文件或元素表。左侧工具包含键、环和立体键。','Open a file or the element table above. Use the toolbar on the left for bonds, rings and stereochemistry.')+
 steps([
 ['填写 DNA 片段和可选循环编号。输入 SMILES 后点「载入」，或导入单一结构的 CDX、CDXML、MOL、SDF 或 SMI。','Enter the DNA tag and optional cycle. Type SMILES and click Load, or open a single structure in CDX, CDXML, MOL, SDF or SMI format.'],
 ['用左侧工具绘制原子、环和键。元素表可向 SMILES 光标位置插入元素，点「载入」更新画布。使用实楔或虚楔表达立体方向。','Draw atoms, rings and bonds with the left toolbar. The periodic table inserts an element into SMILES at the cursor. Click Load to refresh the canvas. Use solid and hashed wedges for stereochemistry.'],
 ['可粘贴 PNG、JPEG 或 WebP。图片仅提供参照，若选择 API 识别，先确认发送，再和原图逐项核对。点「确认并写入映射」。','Paste PNG, JPEG or WebP as a reference. If using API recognition, confirm the request and compare its result with the original. Select Confirm mapping.']
 ])+
 h('如何解释结构列','How to read the structures')+
 list([
 [t('整段查表','Whole tag'),'整段编码对应表中一个分子，按规范化的异构 SMILES 归并。显示顺序可能不同于输入。','A complete tag maps to one supplied molecule. Equivalent normalized isomeric SMILES are grouped. Their spelling can differ from the original.'],
 [t('仅模块','Modules only'),'保留模块顺序。可查看各循环的模块分布和两个循环的共现矩阵。','Preserve the module order. Inspect distributions by cycle and the co-occurrence matrix for any two cycles.'],
 [t('酰胺或酯','Amide or ester'),'按循环顺序查找左侧唯一可识别的羧酸位点和右侧唯一可识别的胺或羟基。若有多个候选或缺少位点，保留组合供复核。','In cycle order, the rule requires one identifiable carboxylic-acid site on the left and one identifiable amine or alcohol site on the right. Multiple or missing sites leave an unresolved combination.'],
 [t('指定连接点','Marked ports'),'用 [*:2] 标出左模块的出端，[*:1] 标出右模块的入端，选择单键或双键。连接点、键型或立体信息无法明确处理时，保留模块。','Mark the left outgoing port [*:2] and right incoming port [*:1]. Choose a single or double bond. Ambiguous ports, bond types or stereochemistry leave separate modules.']
 ])+
 p('结构推测只根据给定规则处理分子图，不判断反应是否发生、收率、副产物或未标记的立体化学。连接结果应与原始结构记录独立核对。','Proposed structures follow the supplied graph rule. It cannot establish reaction success, yield, side products or unspecified stereochemistry. Check products against independent records.')+
 fig('pairs','右上角切换循环。表格列出所有已观察到的组合。','Choose the two cycles above the matrix. The table includes every observed pair.')+
 p('热图按各轴的边际计数显示最多 12 个模块。占比使用该轮全部解码计数作为分母，色阶按平方根变化。只看部分循环时，占比总和不一定为 100%。','Each axis shows up to 12 modules ranked by marginal count. Shares use the round’s decoded total. Shading follows a square-root scale. A subset of cycles may sum to less than 100%.')],
 ['round',t('单轮结果','Single round'),t('先读过滤明细，再看丰度和排名。页首的样本选择器可以把结果切换到单个条码组或读端。','Read Processing before interpreting abundance and rank. Use the scope selector to inspect a single barcode group or read end.'),
 fig('round','左框切换结果类型，右框可设置图形或保存 SVG。','Choose a result tab on the left. Format a plot or save its SVG on the right.')+
 h('先确定分母','Choose the denominator')+
 list([
 [t('保留记录数','Observations'),'合并解码到同一分子的读段，一条或一对计一次。总占比为该分子计数除以当前范围内全部成功解码的计数。','Aggregate reads that decode to the same molecule. Count each record or pair once. Overall share is the molecule count divided by the successful decoded total for the selected scope.'],
 [t('不同 DNA 编码数','Distinct DNA'),'截取后相同的 DNA 只计一次，不同 DNA 若翻译成同一分子则继续归并。选「全部数据」会跨样本去重。没有 UMI 去重或原始分子数校正。','Count each distinct extracted DNA once, then combine encodings for the same molecule. All data deduplicates across samples. This is not UMI correction or an estimate of initial molecule numbers.'],
 [t('解码前占比','Before decoding'),'分子详情中，分子对应的读段数除以通过截取、尚未解码的读段数。该列使用读段口径。','Molecule details divide its read count by the reads in the retained region before decoding. This field always uses observations.']
 ])+
 p('丰度相同的条目按分子标识升序排列。点击排名柱或表格行查看分子和代表 DNA。搜索会查找全部结果。用「统计选项」修改 Top N 或聚类方式，本次导出随之更新，项目原始设置保留。','Ties are ordered by ascending ID. Click a bar or row to see molecule details and one representative DNA. Search covers all results. Options changes Top N or clustering for the current view and exports. The saved project keeps its original settings.')+
 h('核对小分子','Reviewing molecules')+
 p('小分子表会标注结构来自查表、规则推测或待复核的模块组合。点击一行核对结构来源和代表 DNA。结构明确时可以在详情中单独保存 SVG。','The structure column distinguishes supplied molecules, proposed structures and unresolved component lists. Open a row for the source and an example DNA tag. A resolved structure can also be saved as an individual SVG.')+
 fig('del','每一行的结构图与右侧 SMILES、计数和占比相对应。','Structures align with their SMILES, counts and shares.')+
 h('过滤明细和项目概览','Processing and overview')+
 p('输入记录减去未分配、质控剔除、未定位和多重边界，即得到保留记录。选择「全部数据」可查看全项目的处理明细。后续会分别列出过短、阅读框余数、未知密码子、终止或未映射标签。','Retained records equal input minus unassigned, QC failures, missing regions and ambiguous regions. Choose All data to see project-wide processing totals. Decoding lists short reads, partial frames, unknown codons, stops and unmapped tags separately.')+
 p('「项目概览」的四项指标随右上角样本选择变化。点「读段明细」中的一行，可查看文件名、文库、分组和质量值。要核对全部样本，请选「全部数据」，再打开「质量控制」或「文库分布」。','Use the sample selector at the upper right to change the four overview metrics. Select a row in Read details for the file, platform, group and quality scores. To review every sample, select All data and open Quality control or Libraries.')+
 fig('scope','在右上角选一个样本，核对概览指标后再导出。','Select a sample at the top right and check the overview before exporting.')+
 p('选定单个样本后，质控和单轮导出只列出该样本的记录。全项目的处理总数、样本表及条码清单会省略。项目名称和公用设置仍会保留，分享前请检查。','When a sample is selected, QC and single-round exports include its records only. Project-wide processing totals, the sample sheet and the barcode list are omitted. Check the project name and shared settings before sharing.')+
 p('项目概览里双端各计一条，处理流程中一对只计一次。Q20、Q30 的分母是有质量值的碱基。GC 分母包含模糊碱基。逐位点质量图最多覆盖前 4,096 位。文库分布的复杂度用每组前 20,000 条保留读段的序列哈希估计。','Overview counts mates separately, while processing counts each pair once. Q20 and Q30 use all scored bases. GC includes ambiguous bases in the denominator. Quality curves cover at most the first 4,096 positions. Complexity uses sequence hashes from the first 20,000 retained reads per series.')+
 p('初始示例的 24,232 条读段用于质控演示。单轮页和轮间比较中的模拟计数是独立的数据集，不能互相核对总数。','The initial 24,232-read example illustrates QC. Single-round and multi-round synthetic counts use separate datasets, so their totals differ.')+
 link('cluster','如何选择聚类方法','Choose a clustering method')],


 ['cluster',t('聚类与位置分布','Clusters & positions'),t('在「统计与输出」中选择算法。若已有单轮结果，用「统计选项」重新分组，无需重新读入 FASTQ。','Choose a method under Results. For an existing round, use Options to regroup molecules without reading the FASTQ again.'),
 h('哪种方法适合当前数据','Choose a method')+
 list([
 [t('Hamming 连通分量','Hamming components'),'只比较等长序列，逐位计算不同残基的数量。不超过最大距离的序列相连，彼此可达的序列归为一簇。','Compare equal lengths. Count positions with different residues. Link pairs within the maximum distance and group all connected sequences.'],
 [t('Hamming 丰度中心','Hamming leader'),'按丰度降序取中心。新序列归到符合半径条件的首个中心，找不到时另建新簇。每个成员都在中心的指定距离内。','Process sequences in descending abundance. Assign each to the first existing center within the radius, or start a new cluster. Each member is within the chosen radius of its center.'],
 [t('编辑距离','Edit distance'),'允许替换、插入和缺失，每次编辑代价均为 1。按距离阈值连边，适用于长度不同的序列。','Allow substitutions, insertions and deletions at unit cost. Link pairs within the threshold. This accommodates variable lengths.'],
 ['k-mer / Jaccard','取每条序列连续 k 个符号的集合，相似度为交集大小除以并集大小。重复片段只计一次。相似度达标的序列按连通分量分组。','Use the set of contiguous k-symbol words. Similarity is intersection size divided by union size. Repeats count once. Group connected pairs at or above the similarity threshold.'],
 [t('仅相同序列','Identical only'),'每个完整解码序列独立成簇，适合核对合并前的分布。','Each distinct decoded sequence is a separate group. Use this to check the distribution without near-neighbor grouping.']
 ])+
 p('连通分量允许经中间成员连接。例如 A 与 B、B 与 C 均相邻，即使 A 与 C 的距离超过阈值，仍可以归在同一个簇。','A connected component can span several steps. If A links to B and B links to C, A and C can share a cluster even when their distance exceeds the threshold.')+
 fig('clusters','点任意气泡或表格行，跳转到该簇的成员。','Select a bubble or a row to inspect the cluster.')+
 h('读簇内排名','Interpret the rankings')+
 p('簇按所有成员计数之和排序。代表序列为簇内排名第一的分子。簇内占比的分母是该簇总计数，总占比的分母是本轮当前范围内的有效总计数。气泡面积反映成员种数。网络中边表示所选邻接关系，坐标仅用于排版。','Clusters are ranked by summed member counts. The first member is the representative. Within-cluster shares divide by the cluster total. Overall shares divide by the decoded total in scope. Bubble area represents member count. Graph edges follow the chosen rule. Positions are for display.')+
 fig('members','同一行同时显示全局排名、簇内排名和两种占比。','Each row shows global and local rank together with both shares.')+
 h('看残基分布','Inspect residue distributions')+
 p('打开「位置分布」或「查看簇内序列标志」。先选长度，再选按丰度加权或每种分子一次。频率图把每个位点归一化到 100%。信息量图使用 log₂(K) − H，H 为该位点的 Shannon 熵。K 至少为核酸 4 或多肽 20，若观察到更多符号则扩大。未做小样本校正或跨长度比对。','Use Positions or Cluster logo. Select length and choose count weighting or one vote per molecule. Frequencies at each position sum to 100%. Information is log₂(K) − H, where H is per-position Shannon entropy. K starts at 4 for nucleotides and 20 for peptides and expands for more observed symbols. No small-sample correction or cross-length alignment is applied.')+
 fig('logo','右侧三个选择器控制长度、权重和标尺。','The selectors control length, weighting and scale.')+
 p('排名图最多绘制前 5,000 项，气泡图最多 1,500 簇，成员网络最多 120 项，序列标志每页 32 位。图形限制不改变统计和完整结果表。','Rank plots show up to 5,000 IDs, bubbles up to 1,500 clusters, networks up to 120 members and logos 32 positions per page. These limits do not affect the counts or full tables.')],
 ['series',t('轮间比较','Compare rounds'),t('按相同的分子标识追踪多轮结果。比较使用各轮自己的分母，先核对统计口径和解码规则。','Follow the same molecule IDs across rounds. Each round has its own denominator. Compare counting and decoding settings before interpreting a trend.'),
 action(run('series','打开轮间比较','Compare rounds','swap'))+
 steps([
 ['选择 2–40 个单轮项目，或导入从「单轮分析」导出的 JSON。用箭头按时间从早到晚排列，给每轮填写不同的名称。','Add 2–40 single-round projects or import JSON exported from Single round. Use the arrows to put rounds in chronological order. Give each a unique label.'],
 ['选择全部数据或指定项目中的一个样本。必须使用相同的分子类型和计数口径。完整化学结构与仅含模块的组合分开比较。','Use the full project or select a sample. Molecule type and counting unit must match. Compare resolved structure datasets separately from modules-only datasets.'],
 ['选择末轮前 N 位、各轮前 N 位的并集、所有已观测分子，或自定义列表。自定义时每行写一个序列或 SMILES，也可导入首列。','Choose the last round’s Top N, the union of each Top N, all observed IDs or a custom list. Enter one sequence or SMILES per line or import the first column.'],
 ['点「开始比较」，再点「轮次来源」，逐轮核对项目、样本和分母。点「编辑比较」可重新调整顺序或范围。','Click Compare. Open Sources to verify each project, sample and denominator. Choose Edit comparison to change the order or scope.']
 ])+
 fig('compare','上框填写轮次标签，下框决定跟踪哪些分子。','Set unique labels above and choose which molecules to track below.')+
 p('读取轮次或计算时可点「取消」。轮次、顺序和自定义列表会保留，可以修改后重试。已有轮次时打开示例，点「返回我的比较」即可恢复原设置。退出应用前请导出需要保留的结果。','Cancel while loading or computing to keep your round order and custom list for another attempt. If you open a demo after adding rounds, use Back to my setup to restore your selections. Export results you need before quitting.')+
 h('切换表格指标','Choose a table metric')+
 p('在图下方的「轮次明细」选择「占比」「计数」或「排名」。选择只影响各轮的显示，图形和首末轮变化保持不变。Excel 的「轮间比较」表同时包含三项指标，「轮次来源」表保留分母。','Under the plot, use Share, Count or Rank in Round details. Switching metrics leaves the chart and the change columns intact. The Excel Comparison sheet contains all three metrics. The Sources sheet includes the denominators.')+
 fig('metrics','红框内已选「计数」。点「排名」查看同一分子在各轮中的名次。','Count is selected. Choose Rank to see where each molecule placed in each round.')+
 h('用三轮示例核对结果','Check three example rounds')+
 p('打开示例文件夹的 Practice 目录。分别用 Round-01、02、03 的 FASTQ 新建三个项目，技术选 mRNA 展示，保留整条读段和均衡质控，轮次命名为 R1、R2、R3。每轮 13 条中有 1 条因质量未通过。','In the Practice example folder, create separate mRNA Display projects from Round-01, 02 and 03. Name the rounds R1, R2 and R3. Use whole reads and Balanced QC. One of the 13 reads in each file fails QC.')+
 rows([t('分子','Molecule'),'R1','R2','R3'],[['AG',7,4,2],['VG',3,6,6],['VA',2,2,4],[t('合计','Total'),12,12,12]])+
 p('在「轮间比较」中添加三个项目，选择「自定义列表」，导入 Tables/Track.txt。VG 的占比应为 25%、50%、50%。在单轮页点「轮间比较」会带入该轮当前的样本范围和计数口径。','Add the three rounds, choose Custom list and import Tables/Track.txt. VG should have shares of 25%, 50% and 50%. Compare in Single round carries over the active sample and counting unit.')+
 h('变化量的口径','Interpret change')+
 p('例如，某个分子在首轮为 10 / 1,000，在末轮为 12 / 600。占比从 1% 变成 2%，相差 1 个百分点，倍数为 2，log₂ 倍数为 1。','For a molecule observed 10 / 1,000 times initially and 12 / 600 times finally, its share goes from 1% to 2%. The change is 1 percentage point, the fold is 2 and log₂ fold is 1.')+
 p('未检出的计数为零，界面以「—」显示排名。首轮为零时倍数不定义。任一端为零时不计算 log₂ 倍数。未添加伪计数。轮间变化是描述性结果，不能单独解释为活性或亲和力变化。','An undetected molecule has zero count and a dash for its rank. Fold is undefined at a zero baseline. Log₂ fold is undefined when either endpoint is zero. No pseudocount is added. These are descriptive changes and cannot establish activity or affinity.')+
 fig('lines','左框切换图形，右框打开轮次来源。折线和分组柱形每页最多 12 项。','Switch plots on the left and open Sources on the right. Lines and grouped bars show up to 12 IDs per page.')+
 fig('heat','热图按每个分子和轮次标出原始数值。','Each heatmap cell shows the original value for the molecule and round.')+
 p('热图和首末变化每页最多 20 项。热图的色阶按本页最大值计算并开平方，不宜直接比较不同页的色深。系统提示参数有差异时，请核对原始项目或导出的参数。','Heatmaps and change plots show up to 20 IDs per page. Heatmap shading uses a square-root scale with the current page maximum. Check numeric values across pages. Review source settings whenever a difference is flagged.')],
 ['batch',t('多样本分析','Count matrices'),t('直接比较各列的计数分布。此页在本机临时保存结果，与单轮项目和轮间比较相互独立。','Compare the distributions of counts in separate columns. This local session is independent of single rounds and comparisons.'),
 action(run('batch','打开多样本分析','Open count matrices','matrix'),run('examples','示例文件','Examples','folder'))+
 h('从示例开始','Try the example')+
 fig('batch-import','分别选择计数表和登记表，或点右上角的示例。','Select the matrices and ledger separately or load the example at the upper right.')+
 p('侧栏选择「多样本分析」，也可按 '+mod+'8。载入示例得到 44 个样本、11 个系列，总计数为 1,959,967，统一深度为 4,096。示例来自 Benz 等人的已发表表格（10.1002/pro.70174），按原表列出的条目统计。','Choose Count matrices in the sidebar or press '+mod+'8. The example has 44 samples in 11 series, 1,959,967 total counts and a shared depth of 4,096. It uses entries listed in published tables by Benz et al. (10.1002/pro.70174).')+
 h('计数表格式','Count table format')+
 p('在「示例文件」的 Count-tables 文件夹可找到 D_44_table.csv 和 D_44_ledger.csv。自己的表保存为 UTF-8 编码的 CSV 或 TSV，不加引号。每列一个样本。样本代号须以大写字母开头，共 2–20 位，仅用大写字母、数字、下划线或短横线，且至少包含一个数字。','The Count-tables folder in Examples contains D_44_table.csv and D_44_ledger.csv. Use unquoted UTF-8 CSV or TSV with one complete sample per column. A sample code starts with a capital letter, contains a digit and uses 2–20 uppercase letters, digits, underscores or hyphens.')+
 mono('row,A01,A02\ntotal,10,12\n1,6,5\n2,4,7')+
 p('可省略行号列，或将首列命名为 row 表示行号、frequency 表示频次。frequency 模式下，格内数字为具有该频次的条目数。行号或频次须为严格递增的正整数。标明首列时，可在第二行用 total 核对各样本总计数。空值不可用，计数须为非负整数，列总数须大于零。','Omit the index column or use row for row indices and frequency for counts per entry. In frequency mode each cell gives the number of entries with that count. Use strictly increasing positive indices. With either index, an optional total line directly below the header checks column totals. Use nonnegative integers without blanks. Every column must have a positive total.')+
 p('可一次选 1–8 张同格式的计数表，每表至多 64 个样本。不要把同一列分到不同文件中。total 行须统一有或无。整批上限为 128 MiB、500 万行、1,200 万个计数格和 50 万个非零频次类别（分列计）。','Choose 1–8 tables of the same type with up to 64 samples each. Keep every column in one file. Use total in all or none. The batch limits are 128 MiB, five million rows, twelve million count cells and 500,000 nonzero frequency bins counted across columns.')+
 h('怎样关联轮次','Linking rounds')+
 mono('sample,library,target,series,round,stage,span,total,sha256\nA01,B1,T1,A1,1,S1,,10,\nA02,B1,T1,A1,2,S1,,12,')+
 p('登记表可选，至多 128 KiB。样本一一对应。文库、靶点、系列和阶段各用一个大写字母加 1–5 位数字，四项一致时按轮次排序。轮次取 0–999，不重复。跨度可留空或填小于十亿的正整数，系列内须一致。每个样本都须填写总数。','The optional ledger is limited to 128 KiB. List each sample once. Library, target, series and stage use one uppercase letter followed by 1–5 digits. Matching codes define a group sorted by round (0–999 without repeats). Leave span blank or use a positive integer below one billion consistently within a series. Supply every total.')+
 p('校验列可全部留空。首次使用留空时，分析后可导出带校验值的登记表。再次读入时，程序核对代号、总数和频数分布。校验一致无法证明样本最初的身份。未选登记表时只按输入顺序展示各样本，不推断轮次。','Leave every digest blank on first use. After analysis, export the ledger with its digests to check codes, totals and frequency profiles on reimport. Agreement cannot establish original sample identity. Without a ledger the view follows input order and infers no rounds.')+
 h('读图与导出','Reading the chart and exporting')+
 fig('batch-view','上方选择系列，左侧切换指标，右上角导出。','Select a series above the chart, choose a metric at left and export at the upper right.')+
 p('左图展示所选指标，只有相邻的已登记轮次才连线。右图显示每个样本内重新排序的五段计数占比。样本少于或等于十个不同条目时，前十项占比必为 100%。同分布标记仅供核对，不自动合并。','The left panel displays the selected metric. Only consecutive registered rounds are connected. The right panel shows five rank shares, calculated separately within each sample. With ten or fewer distinct entries the top-ten share must be 100%. Matching frequency profiles are flagged and kept separate.')+
 p('统一深度取本批最低总计数与 4,096 的较小值，只用于无放回抽样后的预期条目数。有效条目数为 2 的香农熵次方（熵以比特计）。单次条目的计数占比为只出现一次的条目数除以总计数。同条目概率指无放回抽两次来自同一条目的概率，总计数为 1 时留空。','Shared depth is the smaller of 4,096 and the smallest sample total. It applies only to expected richness under sampling without replacement. Effective richness is two raised to Shannon entropy in bits. Singleton share divides entries seen once by the total count. Collision probability is the chance that two draws without replacement refer to the same entry. It is undefined for a total of one.')+
 p('每页最多显示 8 个样本。Excel、CSV、TSV 和 JSON 包含全批结果，份额为 0–1 的小数。工作簿附当前图形。SVG 与打印或 PDF 限于当前视图。切换工作区保留本次分析。点「重新导入」或退出前，请先导出需要保存的结果。','A page displays up to eight samples. Excel, CSV, TSV and JSON include the entire batch with fractional shares. The workbook includes the visible chart. SVG and print or PDF use the current view. Results survive workspace switches. Export before a new import or quitting.')],
 ['export',t('图形与导出','Figures & export'),t('图旁边的 SVG 按钮保存当前图。窗口右上角的「导出」按当前工作区保存报告、数据表或整组图形。','Use SVG beside a figure for that plot. Export in the upper right saves a report, data or figure bundle for the current workspace.'),
 h('调整格式','Format a figure')+
 p('点击图旁四角展开按钮，可按窗口大小显示，或放大到 100%–300%。较宽的图可横向滚动。放大只影响阅读，SVG 始终保存整张图。','Use the expand icon beside a plot for Fit view or 100–300% zoom. Scroll horizontally to inspect wide plots. SVG exports always include the full plot at its original size.')+
 p('在图形格式中选择预设配色，或点击色块逐一修改。用取色器时先选色号，再在屏幕上点取颜色。可以修改字体、字号、坐标轴标题、纵轴范围、网格和图例。线性、平方根和对数轴适用于丰度及趋势图。对数轴跳过零值。','Choose a palette or edit individual swatches. For the eyedropper, choose a slot and sample a screen color. Adjust type, axis labels, Y bounds, grid and legend. Linear, square-root and logarithmic scales apply to abundance and trend plots. Log plots omit zero values.')+
 fig('format','选择取色位置和纵轴范围。清空上下限可恢复自动范围。','Select a color slot or set axis bounds. Clear the limits for automatic scaling.')+
 p('自定义范围以外的值仍在表格中。组成图、热图、序列标志和变化图使用图中注明的标尺。深色模式只改变屏幕显示，矢量图和报告保留白底。','Values outside the chosen range remain in the table. Composition, heatmap, logo and change plots use the indicated scales. Dark mode changes the screen. Figures and reports keep a paper background.')+
 h('选择要带走的内容','Choose the output')+
 list([
 ['Excel · XLSX','工作簿含完整数值、分表、分析设置和插图。占比为可以继续计算的百分比单元格。','Full tables, analysis settings and figures. Shares are numeric percentages ready for further calculations.'],
 ['Word / HTML / PDF','单轮和轮间报告默认每表显示最多 100 行主要字段，结构图按前 20 位展示。勾选「完整表格」可包含全部行和 Top N 结构。非常大的结果建议使用工作簿。','Single-round and comparison reports default to 100 rows of key fields per table and up to 20 pictured IDs. Select Full tables to include all rows and Top N structures. Use the workbook for very large results.'],
 ['SVG / ZIP','在图上保存单张可编辑 SVG，或一次导出图形、样式、分子结构和图注。多页轮间比较可在 ZIP 中按图形和页码查找。','Save a single editable SVG or export a bundle of plots, settings, structures and captions. Multi-page comparisons are organized by plot and starting index.'],
 ['CSV / TSV','选择要保存的表格。分子表中的 pct 值以 0–100 表示。CSV 中的特殊公式前缀会被保护。','Choose a data table. Values ending in pct are on a 0–100 scale. Spreadsheet formula prefixes in text fields are protected.'],
 ['JSON','在单轮结果页导出的 JSON 可导入轮间比较。导出前确认当前样本范围。质控摘要和轮间比较 JSON 不作为单轮输入。','Export JSON from Single round to import it for comparisons. Check the active scope first. QC summaries and comparison JSON are not single-round inputs.']
 ])+
 fig('export','勾选完整表格，或单独保存用于轮间比较的 JSON。','Choose Full tables or export a round JSON for comparisons.')],


 ['privacy',t('本地数据与联网','Local data & API'),t('常规分析、图形、结构编辑和报告生成在本机运行。联网功能由你单独发起。','Routine analysis, plots, structure editing and reports run locally. Network features are initiated separately.'),
 action(run('history','打开本地项目','Open local projects','folder'))+
 h('查找和整理项目','Find and organize projects')+
 p('点侧栏「项目」旁的「全部」，或按 ⌘L（Windows 用 Ctrl+L）。输入项目名或轮次，可用空格组合关键词。按方向键选择，按 Enter 打开。也可按类型筛选，按名称或创建时间排序。','Select View all beside Projects or press ⌘L on Mac or Ctrl+L on Windows. Search by name or round. Separate terms with spaces. Use the arrow keys and Enter to open a project. Filter by type or sort by name or creation date.')+
 fig('projects','从左到右依次为置顶、重命名和移到废纸篓或回收站。','The three row buttons pin, rename or move a project to the Trash or Recycle Bin.')+
 p('点图钉把常用项目排到前面，再点一次取消置顶。点铅笔输入新名称，按 Enter 保存或按 Esc 取消。重命名保留当前样本和表格筛选。','Pin a project to keep it at the top. Click the pin again to unpin it. Use the pencil to rename, Enter to save or Esc to cancel. Renaming preserves the active sample and table filters.')+
 h('移除和还原','Remove and restore')+
 p('点垃圾桶并确认后，项目存档会进入系统废纸篓或回收站，原始文件和导出副本保留。需要恢复时，在系统中还原文件，或将它移回「项目文件夹」，再点搜索栏右侧的刷新按钮。','After confirmation, the project archive moves to the Trash or Recycle Bin. Source files and exported copies stay in place. To recover a project, restore the file or move it back to the Projects folder, then click Refresh list beside the search bar.')+
 p('列表缺项时先刷新。应用会重新查找项目文件，跳过无法读取的存档。若提示索引无法写入，先检查「项目文件夹」的写入权限。已有存档仍可读取。从备份恢复时请保留原文件名，避免覆盖同名文件。','If a project is missing, refresh the list. GELAnalysis scans for saved projects and skips unreadable files. If the index cannot be written, check write access to the Projects folder. Saved archives can still be read. When restoring a backup, keep the filename and avoid overwriting an existing archive.')+
 h('项目保存在哪里','Project storage')+p('从旧版升级时，如果新目录还不存在，应用会沿用原有项目目录。首次安装使用下列位置。','When upgrading, the app keeps the existing project folder if a new one has not been created. Fresh installations use the path below.')+mono(win?'%APPDATA%\\GELAnalysis\\Projects':'~/Library/Application Support/GELAnalysis/Projects')+
 p('项目中保留文件名、元数据、质控摘要和分析参数。单轮项目还保存截取后的 DNA 序列及计数、边界和映射表。导出时请考虑这些内容的敏感性。','Local projects retain filenames, metadata, QC summaries and settings. Single-round projects also store extracted DNA sequences and counts, flanks and dictionaries. Consider their sensitivity before sharing.')+
 p('勾选「另存处理后的 FASTQ.GZ」后选择目标目录。应用会在新的 GELAnalysis 子目录中保存保留的读段及按原因分组的未通过记录。用 manifest.json 核对输出编号、读端和样本。FASTQ 保存早于翻译和映射，解码失败数请另看过滤明细。','To retain processed FASTQ.GZ files, enable the save option and select a destination. A new GELAnalysis subfolder holds retained reads and excluded records by reason. Use manifest.json to match output IDs to samples and mates. FASTQ output precedes translation and mapping. See Processing for decoding losses.')+
 h('哪些操作会联网','Network actions')+
 p('「在线解读」先列出当前范围的七项数字，包括文件数、读段数、质量碱基数、Q20 与 Q30 碱基数、计数表总数和提示数。确认后才发送。点「取消解读」可停止等待。切换项目或样本会清除上一条答复。','Online summary shows seven numbers for the current selection before sending. Review the file and read counts, scored bases, Q20 and Q30 bases, count-table total and warning count. Confirm to send. Cancel summary stops waiting. Changing the sample or project clears the previous reply.')+
 list([
 [t('本地识别','Local match'),'按模板注释、特征名和长度匹配，不需要密钥。本地助手可回答读段质量、计数和分组问题。','Local rules match annotations, feature names and lengths without a key. The offline assistant can answer questions about quality, counts and groups.'],
 ...(win?[]:[[t('设备端模型','On-device model'),'当系统提供 Apple 设备端模型时，可辅助识别问题类别或选择候选注释。未启用时，本地规则仍可用。','If available, the Apple on-device model can classify a question or select among existing annotations. Local rules remain available without the model.']]),
 ['OpenAI API','在偏好设置中填写 API Key 和模型 ID，密钥仅保留至退出。每次请求需确认，内容依所选任务而定，包括汇总数字、公开描述和候选特征名称及长度、表头或正在查看的图片。可能产生费用。','Set an API key and model ID in Settings. The key stays in memory until quit. Confirm each request. Depending on the feature, review aggregate metrics, a public description and candidate names and lengths, headings or the displayed image. API charges may apply.'],
 [t('联网核对','Web review'),'需要支持搜索的模型和 API 权限，只在现有模板候选区内提供选择建议。请勿在描述、注释或图片中包含保密信息。','Web review requires API access to a search-capable model. Suggestions are restricted to existing candidate regions. Keep confidential information out of descriptions, annotations and images.'],
 ['PubMed / DOI','直接在默认浏览器中打开关键词检索或论文链接，不需要 API Key。不会把浏览器页面自动读回项目。','These actions open a public query or article in your browser without an API key. Browser results are not read back into the project.']
 ])+
 p('联网解读可能有误，尤其是图片中的立体方向、取代基和电荷。请在确认前与原始文件逐项核对。','Online interpretations can be wrong, particularly stereochemistry, substituents or charges in images. Verify against the source before accepting.')],
 ['errors',t('排查问题','Troubleshooting'),t('先看首次出现损失的阶段。可用随附示例区分文件问题和设置问题。','Start with the first stage showing losses. The bundled example can help distinguish a file issue from a settings issue.'),
 h('如何改正输入','Correct an entry')+
 p('点「预览匹配」或「开始分析」后，若输入有误，窗口会跳到需要修改的位置。按红色提示修改，再点原按钮。轮间比较中名称重复时，修改标红的轮次即可。','If a field is invalid when you select Preview or Analyze, the form moves to the field. Correct the value using the message in red and try again. In Compare rounds, rename the highlighted duplicate label.')+
 fig('error','这里的前 N 位填成了 0。改为范围内的整数后重新预览。','Top N is set to 0 here. Enter a whole number in the displayed range and try Preview again.')+
 h('常见问题','Common issues')+
 list([
 [t('无法读取','Import failed'),'确认文件已下载到本机，gzip 文件完整，FASTQ 每条四行且序列、质量行等长。成对文件的样本名、读端标记和读段顺序必须一致。','Check that files are local and gzip streams are intact. FASTQ needs four lines per record with equal sequence and quality lengths. Verify the mate labels, sample names and read order.'],
 [t('未分配','Unassigned'),'核对条码所在读端和首位坐标。平台已拆分的文件无需重复拆分。','Check barcode mate and first base. Skip this step for demultiplexed files.'],
 [t('无有效区间','No region'),'核对模板方向、左右边界和统计读端，用预览区分未定位和多重命中。模板坐标不能直接当作读段位置。','Check the selected mate, orientation and both flanks. Preview distinguishes missing from ambiguous intervals. Template coordinates do not directly specify read positions.'],
 [t('解码为零','No decoded IDs'),'检查阅读框、终止设置、余数处理和实际编码表。DEL 需逐行核对标签宽度、循环编号和未映射值。','Check frame, stop policy, partial codons and the library code. For DEL, check tag widths, cycle numbers and unmapped values.'],
 [t('没有可比较的轮次','No rounds available'),'早期项目或仅质控的项目没有分子计数。请从测序文件新建单轮分析，或导入单轮结果 JSON。','Older or QC-only projects contain no molecule counts. Start a single round from reads or import a single-round JSON.'],
 [t('大项目运行慢','Large datasets'),'编辑距离或相似片段较多时，聚类可能耗时较长。可取消后改选仅合并相同序列，之后在统计选项中重新计算。','Edit distance and dense similarity graphs can take time. Cancel and use Identical only to inspect counts. Recalculate under Options later.'],
 [t('图片或结构不清楚','Unclear structure'),'改用原始 CDX、CDXML、MOL 或异构 SMILES。复杂反应式、多结构图和 OLE 文件不保证能读成单一分子。','Prefer the original CDX, CDXML, MOL or isomeric SMILES. Reactions, multistructure drawings and OLE objects may not import as one molecule.']
 ])+
 h('输入上限','Input limits')+
 p('每项目最多 512 个文件和 512 个数据系列。常规样本表或计数表 XLSX 上限 32 MiB。另行导入的结构、图片或映射文件上限 24 MiB。映射表最多 100,000 行、128 列，存储编码表最高 8 MiB。','Up to 512 input files and 512 data series per project. Regular sample or count XLSX files are limited to 32 MiB. Structure, image and mapping files use a 24 MiB limit. Dictionaries allow 100,000 rows, 128 columns and 8 MiB of stored mappings.')+
 p('单个输入文件或文件对的截取计数上限为 100 万种序列或 64 MiB 的不同序列文本。项目序列计数文本合计上限 128 MiB。超限会提示分批导入，不会静默丢弃低丰度结果。分批项目的比例需按各自分母解释。','Each input file or pair supports up to one million distinct regions or 64 MiB of distinct sequence text. Project tallies are limited to 128 MiB. Excess data triggers a warning rather than silent removal of rare IDs. Shares in separate projects have separate denominators.')+
 link('start','返回示例与预期结果','Return to the example')],
 ['literature',t('方法与文献','Methods & papers'),t('以下论文提供方法背景和解读依据。点击 DOI 会在浏览器打开原文。各算法的实际设置见对应章节。','These papers inform the methods and interpretation. Select a DOI to open the article. The workflow chapters describe the implemented settings.'),
 refs(t('测序质控与信息展示','Read quality and visualization'),[
 ['Chen et al. · fastp','10.1093/bioinformatics/bty560','低质量碱基占比、长度和含糊位点的质控思路。','Quality filtering by low-quality fraction, read length and ambiguous calls.'],
 ['Edgar & Flyvbjerg','10.1093/bioinformatics/btv401','用逐位点错误概率的和表示预期错误数。','Expected errors as a sum of base-level error probabilities.'],
 ['Schneider & Stephens','10.1093/nar/18.20.6097','频率、位点信息量与序列标志。','Symbol frequencies and positional information in sequence logos.'],
 ['Zorita et al. · Starcode','10.1093/bioinformatics/btv053','序列距离聚类及不同分组策略。','Sequence distances and alternative grouping strategies.'],
 ['Ondov et al. · Mash','10.1186/s13059-016-0997-x','k-mer 集合与 Jaccard 相似度。这里使用完整集合计算。','Jaccard similarity of k-mer sets. GELAnalysis compares the full sets.']
 ])+
 refs(t('噬菌体展示与多肽序列','Phage display and peptides'),[
 ['Rentero Rebollo, Sabisz, Baeriswyl & Heinis','10.1093/nar/gku940','多肽序列家族及基序的组织与展示。','Organizing peptide families and visualizing motifs.'],
 ['Matochko et al. · Derda','10.1093/nar/gkt1104','扩增偏倚可能改变序列排名。','Amplification bias can affect rankings.'],
 ['Faucher et al. · Bogyo','10.1021/jacs.5c04424','环肽展示数据的应用背景与结果核对。','Context for reviewing macrocyclic display data.'],
 ['Shave et al. · PuLSE','10.1371/journal.pone.0193332','从读段质控到分子归并的记录。','Tracking read processing and peptide counts.'],
 ['Altendorf et al. · TSAT','10.1016/j.bpr.2024.100166','多轮数据与序列趋势的呈现。','Comparing sequences across rounds.'],
 ['Krejci et al. · Hammock','10.1093/bioinformatics/btv522','隐马尔可夫模型聚类可作方法对照，本版使用距离和集合。','An HMM approach for comparison. GELAnalysis uses distance and set methods.']
 ])+
 refs(t('酵母展示、抗体、DMS 和核酸','Yeast display, antibodies, DMS and nucleotides'),[
 ['Reich et al. · SORTCERY','10.1016/j.jmb.2014.09.025','分选分箱和读段占比具有不同含义。','Sorted-bin information differs from overall read share.'],
 ['Adams et al. · Tite-Seq','10.7554/eLife.23156','定量亲和力需要额外的分箱和滴定数据。','Quantitative affinity analysis requires additional bin and titration data.'],
 ['Miho et al.','10.1038/s41467-019-09278-8','用编辑距离构建抗体序列网络。','Antibody sequence networks based on edit distance.'],
 ['Rubin et al. · Enrich2','10.1186/s13059-017-1272-5','重复、误差与变体评分所需数据。','Replicates and uncertainty in variant scoring.'],
 ['Hoinka et al. · AptaSUITE','10.1016/j.omtn.2018.04.006','HT-SELEX 的跨轮计数和序列归组。','Across-round counts and sequence groups in HT-SELEX.']
 ])+
 refs(t('mRNA 展示和重编程文库','mRNA display and reprogrammed libraries'),[
 ['Blanco et al.','10.1039/c9cp05912a','体外展示数据的序列分布与轮间比较。','Sequence distributions and round comparison in in vitro display.'],
 ['Lee et al.','10.1021/acschembio.3c00159','非标准编码与大环肽家族的解读。','Interpreting noncanonical alphabets and macrocycle families.'],
 ['Zhao et al. · Suga','10.1021/acscentsci.4c01021','mRNA 文库多样性与观察到的分布。','Library diversity and observed distributions.']
 ])+
 refs(t('DNA 编码小分子文库','DNA-encoded chemical libraries'),[
 ['Wellnitz et al. · DELi','10.1186/s13321-026-01296-1','标签映射、分循环解码和结果记录。','Tag dictionaries, cycle decoding and reporting.'],
 ['Faver et al.','10.1021/acscombsci.8b00116','计数变化和定量富集的区别。','Count changes and quantitative enrichment.'],
 ['Zhu et al.','10.1021/acs.jcim.1c00986','重复测量中的计数噪声和不确定性。','Count noise and uncertainty in replicates.'],
 ['Wichert et al.','10.1021/acs.chemrev.4c00284','按单模块和跨循环模块组合检查数据。','Inspecting building blocks and combinations across cycles.']
 ])+
 p('GELAnalysis 提供描述性汇总。这里未执行上述论文的专用亲和力拟合、突变效应模型、序列校错、HMM 聚类或 DEL 显著性检验。','GELAnalysis reports descriptive summaries. Specialized affinity fitting, variant-effect models, error correction, HMM clustering and DEL significance tests are outside this version.')]
 ]
}

