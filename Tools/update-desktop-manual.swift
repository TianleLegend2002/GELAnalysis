#!/usr/bin/swift
// Run after the release and both offline manuals have been verified.
// This is a release step. Opening the app never modifies the Desktop.
import Foundation
import PDFKit

private let files = FileManager.default
private let name = "GELAnalysis 中文操作手册.pdf"
private let source = URL(fileURLWithPath: #filePath).standardizedFileURL
    .deletingLastPathComponent().deletingLastPathComponent()
    .appendingPathComponent("output/pdf/GELAnalysis-Manual-zh-CN.pdf")

private struct Failure: LocalizedError {
    let description: String
    init(_ message: String) { description = message }
    var errorDescription: String? { description }
}

private func verify(_ bytes: Data) throws -> Int {
    guard bytes.starts(with: Data("%PDF-".utf8)), let pdf = PDFDocument(data: bytes),
          !pdf.isLocked, pdf.pageCount > 1,
          let cover = pdf.page(at: 0)?.string,
          cover.contains("GELAnalysis"), cover.contains("操作手册")
    else { throw Failure("未找到可读的 GELAnalysis 中文操作手册。") }
    for n in 0..<pdf.pageCount {
        guard let page = pdf.page(at: n), page.string?.contains("GELAnalysis") == true else {
            throw Failure("手册第 \(n+1) 页无法校验。")
        }
    }
    return pdf.pageCount
}

private func moveToTrash(_ item: URL) throws -> URL? {
    var archived: NSURL?
    try files.trashItem(at: item, resultingItemURL: &archived)
    return archived as URL?
}

private func update(_ data: Data, in directory: URL,
                    archive: (URL) throws -> URL? = moveToTrash,
                    install: (URL, URL) throws -> Void = { try files.moveItem(at: $0, to: $1) }) throws -> String {
    let pages = try verify(data)
    let target = directory.appendingPathComponent(name)
    let previous: Data?
    if files.fileExists(atPath: target.path) {
        let attrs = try files.attributesOfItem(atPath: target.path)
        guard attrs[.type] as? FileAttributeType == .typeRegular else {
            throw Failure("桌面同名项不是普通文件，已保留原状。")
        }
        previous = try Data(contentsOf: target)
        if previous == data { return "桌面已是最新版，共 \(pages) 页。" }
    } else { previous = nil }

    // Stage and read the entire replacement on the destination volume first.
    let temp = directory.appendingPathComponent(".GELAnalysis-\(UUID().uuidString).pdf")
    try data.write(to: temp, options: .withoutOverwriting)
    defer { if files.fileExists(atPath: temp.path) { try? files.removeItem(at: temp) } }
    guard try Data(contentsOf: temp) == data else { throw Failure("手册副本校验失败。") }
    var trashed: URL?
    if let previous {
        guard try Data(contentsOf: target) == previous else {
            throw Failure("桌面文件已发生变化，请重新运行。")
        }
        trashed = try archive(target)
    }
    do {
        try install(temp, target)
        guard try Data(contentsOf: target) == data else { throw Failure("桌面手册校验失败。") }
    } catch {
        if let previous, !files.fileExists(atPath: target.path) {
            if let trash = trashed { try? files.moveItem(at: trash, to: target) }
            if !files.fileExists(atPath: target.path) {
                try previous.write(to: target, options: .withoutOverwriting)
            }
        }
        throw error
    }
    if previous != nil && directory.lastPathComponent == "Desktop" {
        print("旧手册已移到系统废纸篓。", trashed?.path ?? name)
    }
    return "已更新 \(target.path)（\(pages) 页）。"
}

private func selfTest(_ data: Data) throws {
    let root = files.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try files.createDirectory(at: root, withIntermediateDirectories: false)
    defer { try? files.removeItem(at: root) }
    let target = root.appendingPathComponent(name), backup = root.appendingPathComponent("previous")
    let original = Data("previous".utf8)
    try original.write(to: target)
    let archive: (URL) throws -> URL? = { try files.moveItem(at: $0, to: backup); return backup }
    func mustFail(_ action: () throws -> Void) {
        do { try action(); preconditionFailure("Expected a safe refusal") } catch {}
    }
    mustFail { _ = try update(Data(), in: root, archive: archive) }
    mustFail { _ = try update(data, in: root, archive: { _ in throw Failure("test") }) }
    mustFail { _ = try update(data, in: root, archive: archive, install: { _,_ in throw Failure("test") }) }
    precondition((try? Data(contentsOf: target)) == original)
    _ = try update(data, in: root, archive: archive)
    precondition((try? Data(contentsOf: backup)) == original)
    _ = try update(data, in: root, archive: { _ in preconditionFailure("Already current") })
    try files.removeItem(at: target)
    try files.createSymbolicLink(at: target, withDestinationURL: backup)
    mustFail { _ = try update(data, in: root, archive: { _ in preconditionFailure("Symlink") }) }
    try files.removeItem(at: target)
    _ = try update(data, in: root, archive: { _ in preconditionFailure("First installation") })
    precondition((try? Data(contentsOf: target)) == data)
    precondition((try? files.contentsOfDirectory(atPath: root.path).count) == 2)
    print("PASS PDFKit, archive, failure rollback, unchanged copy, symlink and first installation")
}

do {
    let data = try Data(contentsOf: source)
    switch Array(CommandLine.arguments.dropFirst()) {
    case ["--self-test"]:
        try selfTest(data)
    case []:
        let desktop = try files.url(for: .desktopDirectory, in: .userDomainMask, appropriateFor: nil, create: false)
        print(try update(data, in: desktop))
    default:
        throw Failure("Usage: swift Tools/update-desktop-manual.swift [--self-test]")
    }
} catch {
    FileHandle.standardError.write(Data((error.localizedDescription+"\n").utf8))
    exit(1)
}
