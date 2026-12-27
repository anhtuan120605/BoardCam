import UIKit
import AVFoundation

@main
final class App: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = BoardController()
        window = w
        w.makeKeyAndVisible()
        return true
    }
}

final class MarkerReader: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    var update: ((CGRect) -> Void)?
    private var previous = 0.0
    func captureOutput(_ output: AVCaptureOutput, didOutput sample: CMSampleBuffer, from connection: AVCaptureConnection) {
        let now = CACurrentMediaTime()
        guard now - previous > 0.15, let image = CMSampleBufferGetImageBuffer(sample) else { return }
        previous = now
        let region = BoardRegion(image)
        DispatchQueue.main.async { self.update?(region) }
    }
}

final class BoardController: UIViewController {
    private let session = AVCaptureSession()
    private let reader = MarkerReader()
    private let preview = AVCaptureVideoPreviewLayer()
    private let notice = UILabel()
    private var lastSeen = 0.0
    private let full = CGRect(x: 0, y: 0, width: 1, height: 1)
    private var crop = CGRect(x: 0, y: 0, width: 1, height: 1)
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        preview.session = session
        preview.videoGravity = .resizeAspect
        view.layer.addSublayer(preview)
        notice.text = "Đang mở camera…"
        notice.textColor = .white
        notice.textAlignment = .center
        notice.numberOfLines = 0
        view.addSubview(notice)
        reader.update = { [weak self] rect in self?.track(rect) }
        AVCaptureDevice.requestAccess(for: .video) { granted in
            DispatchQueue.main.async {
                if granted { self.configure() }
                else { self.notice.text = "Hãy cho phép BoardCam dùng camera trong Cài đặt." }
            }
        }
    }

    private func configure() {
        let output = AVCaptureVideoDataOutput()
        guard let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let input = try? AVCaptureDeviceInput(device: camera),
              session.canAddInput(input), session.canSetSessionPreset(.hd1920x1080)
        else { notice.text = "Camera 1080p chưa sẵn sàng."; return }
        session.sessionPreset = .hd1920x1080
        session.addInput(input)
        guard session.canAddOutput(output) else { notice.text = "Không lấy được hình ảnh."; return }
        output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
        output.alwaysDiscardsLateVideoFrames = true
        output.setSampleBufferDelegate(reader, queue: DispatchQueue(label: "board.reader"))
        session.addOutput(output)
        orient()
        UIApplication.shared.isIdleTimerDisabled = true
        DispatchQueue.global(qos: .userInitiated).async { [session] in session.startRunning() }
    }

    private func orient() {
        let direction: AVCaptureVideoOrientation = view.window?.windowScene?.interfaceOrientation == .landscapeLeft ? .landscapeLeft : .landscapeRight
        preview.connection?.videoOrientation = direction
        session.outputs.first?.connection(with: .video)?.videoOrientation = direction
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        notice.frame = view.bounds
        orient()
        display(full, animated: false)
    }

    private func track(_ rect: CGRect) {
        notice.isHidden = true
        let now = CACurrentMediaTime()
        if rect.isNull {
            if now - lastSeen >= 5 && crop != full { display(full, animated: true) }
            return
        }
        lastSeen = now
        // Equal fractions of the 16:9 source preserve the original proportions.
        let side = min(1, max(0.25, max(rect.width, rect.height) * 1.08))
        let target = CGRect(x: min(1-side, max(0, rect.midX-side/2)),
                            y: min(1-side, max(0, rect.midY-side/2)), width: side, height: side)
        if abs(target.midX-crop.midX) + abs(target.midY-crop.midY) + abs(side-crop.width) > 0.009 {
            display(target, animated: true)
        }
    }

    private func display(_ region: CGRect, animated: Bool) {
        crop = region
        let bounds = view.bounds
        let width = min(bounds.width, bounds.height * 16/9) / region.width
        let height = width * 9/16
        CATransaction.begin()
        CATransaction.setDisableActions(!animated)
        CATransaction.setAnimationDuration(0.32)
        preview.frame = CGRect(x: bounds.midX-region.midX*width, y: bounds.midY-region.midY*height, width: width, height: height)
        CATransaction.commit()
    }
}
