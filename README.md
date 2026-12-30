# GELAnalysis · Beta 1.0

GELAnalysis 是一款适用于 macOS 和 Windows 的测序文库分析桌面应用。常规分析在本机完成，支持简体中文和英文、浅色和深色界面。

A desktop application for sequencing library analysis on macOS and Windows. Routine analysis runs locally. The interface is available in English and Simplified Chinese.

[软件下载 / Downloads](https://github.com/TianleLegend2002/GELAnalysis-downloads/releases/tag/v1.0.0-beta.1) · [中文手册](https://github.com/TianleLegend2002/GELAnalysis-downloads/releases/download/v1.0.0-beta.1/GELAnalysis-Manual-zh-CN.pdf) · [English manual](https://github.com/TianleLegend2002/GELAnalysis-downloads/releases/download/v1.0.0-beta.1/GELAnalysis-Manual-en.pdf) · [Windows](Windows/README.md) · [方法与参考文献](METHODS.md)

![GELAnalysis guided tour](Preview/Guided-tour-en.png)

© 2026 GELAnalysis

不允许修改、商用。

软件署名显示在侧栏底部。Mac 在「GELAnalysis → 关于 GELAnalysis」查看，Windows 在「帮助 → 关于 GELAnalysis」查看。该标识仅用于软件和操作手册，分析图和用户导出的文件不加水印。第三方组件沿用各自的许可和署名。

## 首次使用

首次使用时，主窗口、菜单和引导默认显示英文。右上角点「中文」或「EN」切换语言，点月亮或太阳切换深浅色。软件会记住你的选择。在「偏好设置 → 外观」中可选择跟随系统。

首次打开本版会自动显示 5 步「新手引导」。按橙框依次体验多样本分析、载入示例、读图、导出和工作簿预览。点「跳过引导」或按 Esc 可退出。完成或退出后，下次启动直接进入工作区。在「帮助 → 新手引导」或「操作手册」右上角可以重看。

练习只使用内置的 44 个匿名样本，不会替换已选文件或现有结果。最后可按需另存示例 Excel。自动弹出状态保存在本机偏好中，首次打开时生效，旧版用户升级后也会看到一次。

[查看中文引导](Preview/Guided-tour-zh.png) · [English preview](Preview/Guided-tour-en.png)

A new profile starts in English. The controls at the upper right change the language and switch between light and dark mode, including during the tour. The app remembers both choices. To follow the system theme, use Settings → Appearance.

The five-step tour opens once per local profile. Click a highlighted control or use Next. Select the highest point on the chart, then preview an Excel export. You can save the sample workbook separately. Esc or Skip tour returns to the previous screen. Replay with **Help → Guided tour** or the button at the top of the Manual.

## 安装包与手册

如已发布安装包，请到 GitHub 仓库的 **Releases** 页面，在对应版本的 **Assets** 中选择下列文件。GitHub 自动生成的 Source code 压缩包只包含仓库文件。

When available, download the matching installer or portable archive from **Releases → Assets**. The automatically generated source archives contain the repository files.

| 设备 | 安装文件 |
| --- | --- |
| macOS 14 及以上，Apple 芯片和 Intel 通用 | `GELAnalysis-1.0-Beta-Universal.dmg` · `GELAnalysis-1.0-Beta-Universal.zip` |
| Windows，Intel / AMD 64 位 | `GELAnalysis-1.0-Beta-Windows-x64.zip` |
| Windows on ARM | `GELAnalysis-1.0-Beta-Windows-arm64.zip` |

Mac 打开 DMG 后，把 GELAnalysis 拖至 Applications。如果工程在 iCloud 云盘里，请用 DMG 或 ZIP 安装。云盘自动附加的 Finder 属性可能导致工程内的 .app 副本无法通过严格签名检查。Windows 完整解压 ZIP 后启动 GELAnalysis.exe，保留旁边的 DLL 和资源目录。Mac 版采用本地临时签名，未公证。Windows 版未签名。如发布页附带 `SHA256SUMS.txt`，可用它核对下载文件。Windows 实机上的安装和窗口行为仍待验证。

[本地项目](Preview/Projects.png) · [单轮分析](Preview/Single-Round.png) · [深色轮间比较](Preview/Compare-Dark.png) · [操作手册](Preview/Manual-zh.png) · [结构核对](Preview/Structure-review.png) · [中英文 PDF](output/pdf/) · [Windows 说明](Windows/README.md) · [方法和参考文献](METHODS.md)

## 多样本分析

在侧栏选择「多样本分析」或按 ⌘8 / Ctrl+8。选择「载入示例」可查看 44 个匿名分布。也可分开选择[计数表](Examples/Count-tables/D_44_table.csv)与[登记表](Examples/Count-tables/D_44_ledger.csv)，再点「开始分析」。[示例来源](Examples/Count-tables/README.txt)列明原表范围。每批限 1–8 张 CSV 或 TSV，每张至多 64 个不同样本。每列使用一个样本代号。登记表可省略，未提供时不会自动推断轮次。

工作簿与纯数据导出按整个批次生成，图形与打印按当前显示范围生成。统计时不读取当前单轮项目，也不会变更已有项目。新建批次或退出前请先导出。详见应用内「操作手册 → 多样本分析」。

Open **Count matrices** with ⌘8 or Ctrl+8. Load the 44-sample example or choose count tables and an optional sample ledger. The local session retains results across views. Export before clearing or quitting. Use the built-in manual for exact limits and formats.

## 单轮与轮间分析

1. 在左下角打开「操作手册 → 快速开始」。点「载入预处理示例」，检查模板候选区间，然后点「预览匹配」。随附模拟数据共 6 条，保留 3 条，未分配、未定位、多重边界各 1 条。开始分析后能看到 2 种多肽。
2. 自带数据请点「新建分析」，先选文库技术和内容，再拖入读段。主窗口直接拖入默认执行整条读段质控，偏好设置里可关闭自动开始。
3. 按需拆分行内条码。质控有均衡、宽松、严格、预期错误数、关闭和自定义选项。双端按对过滤，每对只统计一个指定读端。可选择另存处理后的 FASTQ.GZ、未通过的记录及清单。
4. 已截取的读段直接按整条处理。噬菌体和酵母展示可另选 SnapGene .dna、单条 FASTA 或 TXT 模板，核对候选区和方向。也可手动输入两侧固定序列或坐标。固定边界各 6–500 个明确碱基，结果不含两侧边界。原始读段坐标从 1 起计，含首尾。
5. 核对阅读框、密码子表或 DEL 映射后开始分析。结果页先检查「过滤明细」。更换 Top N、计数口径、聚类算法时，使用「统计选项」，无需再读原始文件。临时改动保留在当前视图和本次导出中。
6. 在「轮间比较」添加本机单轮或导入单轮 JSON，填写不同的标签并按时间排序。可选末轮前 N 位、每轮前 N 位并集、全部观测分子或自定义列表。[三轮练习](Examples/Practice/README.txt) 随附 FASTQ、编码表及期望计数。
7. 右上角按当前工作区导出。Excel 包含完整表格。Word、HTML、PDF 默认生成精简报告，可勾选完整表格。CSV / TSV 可选数据表，JSON 保留计算数据，SVG 可保存单图或成组导出。Mac 通过系统打印面板存 PDF，Windows 直接另存为 PDF。

界面快捷键为 ⌘N / Ctrl+N 新建，⌘O / Ctrl+O 选文件，⌘E / Ctrl+E 导出，⌘P / Ctrl+P 打印或存为 PDF。按 ⌘1–8 / Ctrl+1–8 切换工作区，在新建分析中用 1–4 配合同一修饰键切换分区。点右上角问号或按 F1 查看当前页帮助。在操作手册中按 ⌘F / Ctrl+F 查找关键词，点击截图查看全图。

按 ⌘L / Ctrl+L 打开本地项目，输入项目名和轮次即可查找。图钉可置顶，铅笔可重命名。新建分析里可撤销文件移除。关闭窗口或退出应用时可选择继续编辑或运行。轮间结果中点「轮次来源」核对各轮分母，表格支持「占比 / 计数 / 排名」切换。已有轮次时打开示例，点「返回我的比较」恢复原来的顺序和自定义列表。

## 文库与分析

| 任务 | 输入、算法和边界 |
| --- | --- |
| 展示文库、抗体和蛋白等 | 读取四行式 Phred+33 FASTQ/FQ，或多行核酸 FASTA/FA/FNA，支持 gzip。FASTA 不含碱基质量。R1/R2 按文件名配对，不合并读段。 |
| 多肽、mRNA、RaPID | 标准密码子表、自定义残基、阅读框、终止和末端余数设置。仅按线性编码解读，不能从核酸自动确定环化、交联或折叠。 |
| DEL 多肽 | 直接输入 DNA 与氨基酸对应关系，或导入 CSV、TSV、XLSX。可按循环指定，逐段解析要求编码无前缀冲突。 |
| DEL 小分子 | 整码查表、模块组合、酰胺、酯或标记连接点的单键与双键。内置绘图器支持 118 元素、环和立体键，可导入单个 CDX、CDXML、MOL、SDF 或 SMILES 结构。Excel 浮动图片按锚点行关联，需手动复核或确认使用 API。 |
| 序列分组 | Hamming 连通分量、Hamming 丰度中心、Levenshtein 编辑距离、k-mer Jaccard 或仅相同序列。全部有效分子参与分组，Top N 只控制展示。 |
| 其他输入 | CSV、TSV、XLSX 可作样本表或汇总计数表。计数表和旧项目的质控摘要缺少重解码所需的 DNA 计数。请在单轮模式下重新选择读段。 |

精确行内条码支持 1–64 个互不重复、等长的 A/C/G/T 标记。可变区仅在选定方向精确查找，反链注释会提示复核。未实现独立 I1/I2、BCL、BAM、CRAM、Phred+64 输入。模板及化学文档支持常见的连续注释和单结构子集。多结构图、OLE 对象、复杂立体信息可能无法完整转换。化学连接结果应视作候选结构。测序占比不能单独证明活性、亲和力或突变效应。

单个文件或文件对限 100 万种不同区间或 64 MiB 不同序列文本，项目总计数文本上限 128 MiB。编辑距离、稠密相似集合或完整大报告需要较多时间与内存。预览只读首个文件或文件对的前 2,000 条，不写入处理结果。更多说明及 23 篇方法文献见「操作手册 → 方法与文献」。

## 本地数据与联网

- 升级保留原项目位置。首次安装的 Mac 项目目录为 `~/Library/Application Support/GELAnalysis/Projects`，Windows 为 `%APPDATA%\GELAnalysis\Projects`。项目中可能包含文件名、样本和分组、条码、建库规则、截取后的 DNA 及其计数。移除项目需要确认。存档会进入系统废纸篓或回收站。还原后刷新项目列表即可重新打开。原始输入和已导出的文件保留。
- 选择单个样本后，质控、单轮导出及在线摘要跟随当前选择。导出会省略全项目处理明细、条码清单和样本表。项目名和公用设置仍保留。
- API Key 可选，仅保留到退出。调用在线摘要、候选注释建议、表头识别或单张图片转录前会提示确认。请只提交可以外发的描述、注释或结构图片。PubMed 和 DOI 在外部浏览器打开。保存或分享结果前请检查其中的项目和序列信息。
- 模拟项目、独立的单轮和比较示例用于演示软件。分析结果只描述所加载的数据。

## English

Use the question mark or F1 for page help. Choose **Undo removal** in setup to restore files, and use **Sources** in a comparison to verify each denominator. Open **Manual → Quick start** for a six-record check. The PDF button opens a local copy in the current language. **New analysis** configures single rounds, including optional inline barcodes, QC, region selection and a decoding rule. Dropping files on the main window defaults to whole-read QC. Use **Compare rounds** to combine selected local results or previously exported single-round JSON. See the [three-round exercise](Examples/Practice/README.txt) for sample input and expected counts.

Open **Local projects** with ⌘L or Ctrl+L. Search by name or round and pin frequently used projects. Removing a project moves its archive to the system Trash or Recycle Bin. Restore the file and refresh the list to reopen it. A sample selection limits QC and round exports and online summaries to that selection.

Projects include retained region counts and user-provided metadata. Keep them private and review exports before sharing. The default workflow requires no API key. Check proposed structures, mappings and transcription of diagrams before use. The app reports descriptive read counts, grouping and trends. Use the illustrated manual for filtering definitions, denominators, size limits and method references.

## Source and rebuild

The macOS app uses Swift, AppKit, WebKit, C++17 and zlib. The Windows package uses Electron and a separate streaming reader. Both share the local browser-side analysis, charts, mapping editor, manual and export code in `Web`. Browser dependencies are bundled. To rebuild them separately, run `npm ci` and `node vendor.cjs` from `Tools/ui-deps`. See [third-party notices](Web/third-party/) and the [Saxes license](Windows/Saxes-LICENSE.txt). For the bundled count example, see the [data source](Examples/Count-tables/README.txt).

Run on macOS with Apple Command Line Tools and Node.js 24. The Intel checks on Apple silicon require Rosetta. Windows packaging and archive tests are documented [here](Windows/README.md).

~~~sh
Tools/test.sh arm64
Tools/test.sh x86_64
node Tests/rounds.cjs
node Tests/scope.cjs
node Tests/scale.cjs 100000
QA_DIR="$(mktemp -d)" Tools/ui-test.sh arm64
QA_DIR="$(mktemp -d)" Tools/ui-test.sh x86_64
Tools/build.sh
Tools/package.sh
~~~

The UI checks use separate QA storage. Run `python3 Tests/verify_studio.py /path/to/QA-folder` with openpyxl, python-docx, Pillow and pypdf for independent report validation. The manual renderer accepts `Electron Tools/print-manual.cjs /path/to/temp output/pdf`. Rebuild both platform packages after updating the illustrated manuals. The original application icon and rebuild tools are in `Assets` and `Tools/icon.sh`.

### Keep both manuals in sync

Update the two languages together in `Web/manual.js`. For changed controls, check capture selectors in `Windows/tests/guide-marks.cjs` and run the studio UI test from [the Windows build notes](Windows/README.md). Use the directory printed after `QA files` for `CAPTURES`. Set `ELECTRON` to the host Electron executable. The PDF check uses Python with pypdf.

~~~sh
node Tools/sync-guide.cjs "$CAPTURES" --update
node Tools/sync-guide.cjs
stage="$(mktemp -d)"
"$ELECTRON" "$PWD/Tools/print-manual.cjs" "$stage" "$PWD/output/pdf"
python3 Tools/check-manual.py output/pdf --repair
~~~

Review the captured callouts and both PDF layouts before packaging. Run `node Tools/sync-guide.cjs "$CAPTURES"` without `--update` to compare current control positions with the manual.


### 更新桌面的中文手册

每次发布前，更新应用内中英文手册，生成并校验两份 PDF，重新打包，并比对各包里的手册。Mac 上更新完成后在工程根目录执行以下命令。

~~~sh
python3 Tools/verify-release-guides.py
swift Tools/update-desktop-manual.swift --self-test
swift Tools/update-desktop-manual.swift
~~~

最后一步只更新当前用户桌面的 `GELAnalysis 中文操作手册.pdf`。程序会先在桌面校验新副本，再把同名旧版移到系统废纸篓。文件内容一致时跳过。日常打开应用不会写入桌面。

## Technical references


The independent .dna reader follows the packet layout documented by [Bio.SeqIO.SnapGeneIO](https://github.com/biopython/biopython/blob/master/Bio/SeqIO/SnapGeneIO.py). Compatibility was checked against [the Biopython sample-d.dna test fixture](https://github.com/biopython/biopython/tree/master/Tests/SnapGene), which is not distributed here. The optional text summary follows the [OpenAI Responses API](https://developers.openai.com/api/docs/guides/text/). Local intent classification checks [Apple Foundation Models availability](https://developer.apple.com/documentation/foundationmodels/generating-content-and-performing-tasks-with-foundation-models).

### Guided tour checks

The tutorial uses `Web/tour.js` and `Web/tour.css`. The isolated preview shares the chart and export code. Mac uses UserDefaults and Windows uses its existing profile preferences. No tutorial state is written to projects.

~~~sh
QA_DIR="$(mktemp -d)" Tools/tour-test.sh arm64
QA_DIR="$(mktemp -d)" Tools/tour-test.sh x86_64
GEL_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node Tests/tour-ui.cjs "$(mktemp -d)"
GEL_TOUR_ONLY=1 node Windows/tests/ui.cjs "$ELECTRON" "$(mktemp -d)" studio
GEL_TOUR_ONLY=1 node Windows/tests/release.cjs "$ELECTRON"
~~~

The optional browser test uses Playwright. The tour-only studio check captures two tour illustrations per language. GEL_COUNT_ONLY=1 also captures the updated toolbar, help and count screens. Use the complete studio check to regenerate every illustration.
