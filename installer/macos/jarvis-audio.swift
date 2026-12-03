// jarvis-audio: records one audio track for Jarvis on macOS and writes it to stdout as 16 kHz mono 16-bit PCM.
//   jarvis-audio mic      the default microphone
//   jarvis-audio system   the sound the computer plays (ScreenCaptureKit, macOS 13 or later)
// Problems go to stderr as one line "<code>: <details>", read by recorder.js. It stops when killed or when stdout closes.
import AVFoundation
import CoreGraphics
import CoreMedia
import Foundation
import ScreenCaptureKit

let rate = 16000.0
let outFormat = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: rate, channels: 1, interleaved: true)!
let out = FileHandle.standardOutput

func fail(_ code: String, _ detail: String = "") -> Never {
    let line = code + (detail.isEmpty ? "" : ": " + detail) + "\n"
    FileHandle.standardError.write(line.data(using: .utf8)!)
    exit(1)
}

func emit(_ buffer: AVAudioPCMBuffer) {
    guard let p = buffer.int16ChannelData, buffer.frameLength > 0 else { return }
    let data = Data(bytes: p[0], count: Int(buffer.frameLength) * 2)
    // Jarvis has stopped listening: nothing left to do.
    do { try out.write(contentsOf: data) } catch { exit(0) }
}

final class Resampler {
    private var converter: AVAudioConverter?
    private var inFormat: AVAudioFormat?

    func push(_ input: AVAudioPCMBuffer) {
        if converter == nil || inFormat != input.format {
            inFormat = input.format
            converter = AVAudioConverter(from: input.format, to: outFormat)
        }
        guard let converter = converter, input.frameLength > 0 else { return }
        let capacity = AVAudioFrameCount(Double(input.frameLength) * rate / input.format.sampleRate) + 64
        guard let output = AVAudioPCMBuffer(pcmFormat: outFormat, frameCapacity: capacity) else { return }
        var given = false
        var error: NSError?
        _ = converter.convert(to: output, error: &error) { _, status in
            if given {
                status.pointee = .noDataNow
                return nil
            }
            given = true
            status.pointee = .haveData
            return input
        }
        if error == nil { emit(output) }
    }
}

// MARK: microphone

let engine = AVAudioEngine()
let micResampler = Resampler()

func startMic() {
    let input = engine.inputNode
    let format = input.outputFormat(forBus: 0)
    if format.sampleRate == 0 || format.channelCount == 0 { fail("no-microphone") }
    input.installTap(onBus: 0, bufferSize: 4096, format: format) { buffer, _ in micResampler.push(buffer) }
    do { try engine.start() } catch { fail("microphone", error.localizedDescription) }
}

func recordMic() {
    switch AVCaptureDevice.authorizationStatus(for: .audio) {
    case .authorized:
        startMic()
    case .notDetermined:
        AVCaptureDevice.requestAccess(for: .audio) { granted in
            if !granted { fail("permission-microphone") }
            DispatchQueue.main.async { startMic() }
        }
    default:
        fail("permission-microphone")
    }
}

// MARK: computer sound

func pcmBuffer(_ sample: CMSampleBuffer) -> AVAudioPCMBuffer? {
    guard let desc = CMSampleBufferGetFormatDescription(sample),
          let asbd = CMAudioFormatDescriptionGetStreamBasicDescription(desc),
          let format = AVAudioFormat(streamDescription: asbd) else { return nil }
    let frames = AVAudioFrameCount(CMSampleBufferGetNumSamples(sample))
    guard frames > 0, let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames) else { return nil }
    buffer.frameLength = frames
    let status = CMSampleBufferCopyPCMDataIntoAudioBufferList(sample, at: 0, frameCount: Int32(frames), into: buffer.mutableAudioBufferList)
    return status == noErr ? buffer : nil
}

@available(macOS 13.0, *)
final class SystemAudio: NSObject, SCStreamOutput, SCStreamDelegate {
    private var stream: SCStream?
    private let resampler = Resampler()
    private let queue = DispatchQueue(label: "jarvis.audio")

    func start() {
        SCShareableContent.getExcludingDesktopWindows(false, onScreenWindowsOnly: true) { content, error in
            guard let display = content?.displays.first else {
                fail("permission-screen", error?.localizedDescription ?? "")
            }
            let filter = SCContentFilter(display: display, excludingApplications: [], exceptingWindows: [])
            let config = SCStreamConfiguration()
            config.capturesAudio = true
            config.sampleRate = 48000
            config.channelCount = 1
            // The video can't be turned off: keep it tiny and slow.
            config.width = 2
            config.height = 2
            config.minimumFrameInterval = CMTime(value: 1, timescale: 1)
            let stream = SCStream(filter: filter, configuration: config, delegate: self)
            do {
                try stream.addStreamOutput(self, type: .audio, sampleHandlerQueue: self.queue)
                try stream.addStreamOutput(self, type: .screen, sampleHandlerQueue: self.queue)
            } catch {
                fail("system-audio", error.localizedDescription)
            }
            stream.startCapture { error in
                if let error = error { fail("system-audio", error.localizedDescription) }
            }
            self.stream = stream
        }
    }

    func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .audio, sample.isValid, let buffer = pcmBuffer(sample) else { return }
        resampler.push(buffer)
    }

    func stream(_ stream: SCStream, didStopWithError error: Error) {
        fail("system-audio", error.localizedDescription)
    }
}

var systemAudio: AnyObject?

func recordSystem() {
    guard #available(macOS 13.0, *) else { fail("unsupported-system") }
    // The first time, macOS shows its own dialog; the permission applies to the next recording.
    if !CGPreflightScreenCaptureAccess() {
        _ = CGRequestScreenCaptureAccess()
        fail("permission-screen")
    }
    let capture = SystemAudio()
    systemAudio = capture
    capture.start()
}

// MARK: main

signal(SIGPIPE, SIG_IGN)
switch CommandLine.arguments.dropFirst().first ?? "" {
case "mic": recordMic()
case "system": recordSystem()
default: fail("usage", "jarvis-audio mic | system")
}
dispatchMain()
