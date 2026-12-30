# GELAnalysis Beta 1.0 for Windows

如已发布本版，请在 GitHub 的 **Releases → Assets** 选择与你的电脑匹配的文件。

| 系统类型 | 便携版 |
| --- | --- |
| 64 位 Intel / AMD | `GELAnalysis-1.0-Beta-Windows-x64.zip` |
| Windows on ARM | `GELAnalysis-1.0-Beta-Windows-arm64.zip` |

在「设置 → 系统 → 系统信息」中核对系统类型。完整解压 ZIP 后，打开文件夹中的 **GELAnalysis.exe**，保留相邻的 DLL、locales、resources 和其他文件。本版未签名。如发布页附带 `SHA256SUMS.txt`，可用它核对文件。请遵守设备的应用运行策略。

## 先试一次

首次打开默认使用英文。点右上角「中文」切换语言，点月亮或太阳切换深浅色。按橙框完成新手引导。按 Esc 或点「跳过引导」退出。之后可在「帮助 → 新手引导」或「操作手册」右上角重看。练习不会替换你的项目和导入结果。仅在选择另存并确认后保存示例工作簿。

New profiles start in English. Switch languages or change the theme at the upper right. Both choices are remembered. Follow the highlights on first launch. Choose Skip tour or press Esc to exit. Replay from Help → Guided tour or the Manual. The exercise uses an independent example and only saves a workbook on request.

1. 点侧栏「操作手册」浏览全部章节，**F1** 可直接打开当前页帮助。右上角可切换中英文和深浅色。在「快速开始」载入预处理示例，预览应保留 6 条中的 3 条。
2. 按 **Ctrl+N** 新建分析。选择技术、文库内容、Top N 和文件。条码拆分可跳过。按 **Ctrl+1–4** 切换分区。移除文件后可点「撤销移除」。按 **Ctrl+O** 可选文件，主窗口直接拖入默认执行整读段质控。
3. 在「定位与解码」选择已截取读段、固定边界、坐标或支持平台的模板。DEL 使用独立的编码表导入入口，可以核对 Excel 图片和 SMILES。
4. 单轮结果中可重设算法与统计口径，点击簇和成员查看详情。「轮间比较」接受本地单轮或单轮导出的 JSON。点「轮次来源」查看各轮分母，在「轮次明细」切换占比、计数和排名。练习文件在 `resources\Examples\Practice`。
5. 按 **Ctrl+E** 导出，按 **Ctrl+P** 保存 PDF。Word、Excel、HTML、CSV/TSV、JSON 与整组 SVG 均从当前工作区生成。
6. 按 **Ctrl+L** 打开本地项目。可以搜索、筛选、置顶或重命名。移除项目需要确认。要找回项目，在回收站中还原存档，然后刷新项目列表。

## 数据与限制

升级保留原项目位置。首次安装的项目在 `%APPDATA%\GELAnalysis\Projects`，可能含截取的 DNA 序列计数、条码、建库设置、备注、文件名和样本标签。原始输入保留。选择单个样本后，质控和单轮导出会省略全项目处理明细、条码清单及样本表。分享前请检查项目名称和公共设置。常规分析离线完成。在线摘要、注释建议、表头匹配或单张结构图转录需要另行确认。API 密钥仅在本次进程中使用。打开文献链接或 PubMed 会调用系统浏览器。

请复核模板方向、解码规则和推测结构。该版本报告的是计数和分布。更多限制见[总说明](../README.md)和手册的「排查问题」。

[中文界面](../Preview/Windows-zh.png) · [English UI](../Preview/Windows-en.png) · [模板](../Preview/Windows-template.png) · [中英文 PDF](../output/pdf/)

## English quick start

Extract all files for your processor and open **GELAnalysis.exe**. This portable build is unsigned. No separate runtime is required. Press **F1** for help on the current page, **Ctrl+N** to start a new round, **Ctrl+E** to export, and **Ctrl+P** to save a PDF. The main window defaults to whole-read QC on drop. Choose New analysis to configure regions, barcode assignment and decoding. Try `resources\Examples\Practice` for local comparisons.

Upgrades retain the original project directory. New projects in `%APPDATA%\GELAnalysis\Projects` can contain retained DNA counts, sample labels, notes, dictionary entries and analysis settings. Review exports before sharing. The API key stays in memory. Online interpretation requires confirmation.

## Development

The Windows app reuses the local UI under `../Web` and read-only examples under `../Examples`. A sandboxed renderer talks to the desktop process through a restricted preload bridge. File analysis runs in a worker thread with cancellation. Windows-specific labels, shortcuts and controls are applied in the staging directory. The macOS bundle and its source remain unchanged.

Build from this directory with Node.js 24, npm and Python 3.10+ on a development machine. The build downloads the two official Windows runtimes from the [Electron 45.8.1 release](https://github.com/electron/electron/releases/tag/v45.8.1) or uses a local cache. SHA-256 hashes are checked before unpacking. Each executable embeds the GELAnalysis icon, version metadata and the [ASAR header integrity value](https://www.electronjs.org/docs/latest/tutorial/asar-integrity). The build reopens both ZIPs, checks PE machine types and dependencies, verifies ASAR contents, then writes both archives and their checksum list in `../Release`.

~~~sh
npm ci --ignore-scripts
node tests/engine.cjs
python3 tools/build.py
~~~

To check the UI and unmodified application archives, pass an official Electron 45.8.1 executable for the **host** OS to each test. The test harness uses a temporary profile. The UI test replaces native file pickers with fixture paths, then validates exported files. The release test loads the two packaged ASARs sequentially in a host runtime and verifies that the project survives a restart.

~~~sh
node tests/ui.cjs /path/to/host/Electron
node tests/ui.cjs /path/to/host/Electron /tmp studio
node tests/release.cjs /path/to/host/Electron
~~~

The two portable packages are cross-built on Apple silicon. Verification covers PE machine types, resources, application integrity, common engine fixtures and the archived code on the matching host Electron runtime. Windows desktop behavior and SmartScreen prompts still need verification on Windows hardware.

 
多样本分析（Ctrl+8）
可载入 44 个匿名样本的分布，也可在 Examples 的 Count-tables 中找到表格和登记表示例。多样本会话不自动存入本地项目，退出前请导出。

Count matrices (Ctrl+8)
Open the 44-sample example or see Count-tables under Examples. Export before quitting. This separate workspace does not modify your projects.
