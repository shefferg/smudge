import Capacitor
import Foundation

// Smudge's own folder in the user's iCloud. It is not shown in the Files app, and no one but the user can reach it.
// It works only when the app is signed with the iCloud container; without it `status` says that it is not available.
@objc(ICloudPlugin)
public class ICloudPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ICloudPlugin"
    public let jsName = "ICloud"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise)
    ]
    private let queue = DispatchQueue(label: "smudge.icloud", qos: .utility)
    private var search: NSMetadataQuery?
    private var observer: NSObjectProtocol?

    private func folder() -> URL? {
        guard FileManager.default.ubiquityIdentityToken != nil,
              let base = FileManager.default.url(forUbiquityContainerIdentifier: nil) else { return nil }
        let dir = base.appendingPathComponent("Smudge", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    // Runs away from the screen, with the folder at hand.
    private func work(_ call: CAPPluginCall, _ body: @escaping (URL) throws -> Void) {
        queue.async {
            guard let dir = self.folder() else { call.reject("iCloud is not available", "auth"); return }
            do { try body(dir) } catch {
                let e = error as NSError
                let full = e.domain == NSCocoaErrorDomain && [NSFileWriteOutOfSpaceError, NSUbiquitousFileNotUploadedDueToQuotaError].contains(e.code)
                let offline = e.domain == NSCocoaErrorDomain && [NSUbiquitousFileUnavailableError, NSUbiquitousFileUbiquityServerNotAvailable].contains(e.code)
                call.reject(e.localizedDescription, full ? "full" : offline ? "offline" : "cloud")
            }
        }
    }

    private func file(_ dir: URL, _ call: CAPPluginCall) throws -> URL {
        guard let name = call.getString("name"), !name.isEmpty, !name.contains("/"), !name.hasPrefix(".") else {
            throw NSError(domain: "smudge", code: 1, userInfo: [NSLocalizedDescriptionKey: "bad name"])
        }
        return dir.appendingPathComponent(name)
    }

    private static func rev(_ date: Date?, _ size: Int?) -> String { "\(Int64((date?.timeIntervalSince1970 ?? 0) * 1000))-\(size ?? 0)" }

    @objc func status(_ call: CAPPluginCall) {
        queue.async { call.resolve(["available": self.folder() != nil]) }
    }

    // Asks iCloud itself, so files that were not brought to this device yet are in the list too.
    @objc func list(_ call: CAPPluginCall) {
        work(call) { _ in
            DispatchQueue.main.async {
                self.finishSearch()
                let query = NSMetadataQuery()
                query.searchScopes = [NSMetadataQueryUbiquitousDataScope]
                query.predicate = NSPredicate(format: "%K LIKE '*'", NSMetadataItemFSNameKey)
                self.search = query
                self.observer = NotificationCenter.default.addObserver(forName: .NSMetadataQueryDidFinishGathering, object: query, queue: .main) { _ in
                    query.disableUpdates()
                    var files: [[String: String]] = []
                    for case let item as NSMetadataItem in query.results {
                        guard let url = item.value(forAttribute: NSMetadataItemURLKey) as? URL, url.deletingLastPathComponent().lastPathComponent == "Smudge",
                              let name = item.value(forAttribute: NSMetadataItemFSNameKey) as? String else { continue }
                        let date = item.value(forAttribute: NSMetadataItemFSContentChangeDateKey) as? Date
                        let size = (item.value(forAttribute: NSMetadataItemFSSizeKey) as? NSNumber)?.intValue
                        files.append(["name": name, "rev": ICloudPlugin.rev(date, size)])
                    }
                    self.finishSearch()
                    call.resolve(["files": files])
                }
                if !query.start() { self.finishSearch(); call.reject("iCloud did not answer", "offline") }
            }
        }
    }

    private func finishSearch() {
        search?.stop()
        search = nil
        if let observer = observer { NotificationCenter.default.removeObserver(observer) }
        observer = nil
    }

    // A coordinated read waits until iCloud has brought the file.
    @objc func read(_ call: CAPPluginCall) {
        work(call) { dir in
            let url = try self.file(dir, call)
            try? FileManager.default.startDownloadingUbiquitousItem(at: url)
            var problem: NSError?, data: Data?, inner: Error?
            NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &problem) { do { data = try Data(contentsOf: $0) } catch { inner = error } }
            if let e = problem ?? inner { throw e }
            call.resolve(["data": (data ?? Data()).base64EncodedString()])
        }
    }

    @objc func write(_ call: CAPPluginCall) {
        work(call) { dir in
            let url = try self.file(dir, call)
            guard let text = call.getString("data"), let data = Data(base64Encoded: text) else { call.reject("no data", "cloud"); return }
            var problem: NSError?, inner: Error?
            NSFileCoordinator().coordinate(writingItemAt: url, options: .forReplacing, error: &problem) { do { try data.write(to: $0, options: .atomic) } catch { inner = error } }
            if let e = problem ?? inner { throw e }
            let kept = try FileManager.default.attributesOfItem(atPath: url.path)
            call.resolve(["rev": ICloudPlugin.rev(kept[.modificationDate] as? Date, (kept[.size] as? NSNumber)?.intValue)])
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        work(call) { dir in
            let url = try self.file(dir, call)
            var problem: NSError?, inner: Error?
            NSFileCoordinator().coordinate(writingItemAt: url, options: .forDeleting, error: &problem) { do { try FileManager.default.removeItem(at: $0) } catch CocoaError.fileNoSuchFile { } catch { inner = error } }
            if let e = problem ?? inner { throw e }
            call.resolve()
        }
    }
}

// The app's own view controller: the usual one, with the plugin above added.
class SmudgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() { bridge?.registerPluginInstance(ICloudPlugin()) }
}
