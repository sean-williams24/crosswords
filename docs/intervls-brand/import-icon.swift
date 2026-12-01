import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

// Export the waveform as an opaque app icon and keep the original lockup for the splash.
let root = URL(fileURLWithPath: CommandLine.arguments.dropFirst().first ?? FileManager.default.currentDirectoryPath)
let kit = root.appendingPathComponent("docs/intervls-brand")
let sourceURL = kit.appendingPathComponent("Coral Intervls Waveform Icon.png")
let sourceData = try Data(contentsOf: sourceURL)
let splashData = try Data(contentsOf: kit.appendingPathComponent("intervls-icon.png"))
let colorSpace = CGColorSpace(name: CGColorSpace.sRGB)!
let width = 1024
let height = 1024
let bytesPerRow = width * 4

func loadImage(_ data: Data, sideLength: Int) -> CGImage {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil),
          image.width == sideLength, image.height == sideLength else {
        fatalError("Expected a \(sideLength) × \(sideLength) image.")
    }
    return image
}

func pixels(_ image: CGImage) -> Data {
    let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
                            bytesPerRow: bytesPerRow, space: colorSpace,
                            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.interpolationQuality = .high
    context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
    return Data(bytes: context.data!, count: bytesPerRow * height)
}

let sourceSide = 1254
let croppedSide = 1026
let cropInset = (sourceSide - croppedSide) / 2
let waveform = loadImage(sourceData, sideLength: sourceSide)
let crop = CGRect(x: cropInset, y: cropInset, width: croppedSide, height: croppedSide)
guard let croppedWaveform = waveform.cropping(to: crop) else {
    fatalError("Could not crop the supplied waveform.")
}
let resizedPixels = pixels(croppedWaveform)
guard stride(from: 3, to: resizedPixels.count, by: 4).allSatisfy({ resizedPixels[$0] == 255 }) else {
    fatalError("The supplied icon has transparent pixels. Supply an opaque background before importing.")
}
let provider = CGDataProvider(data: resizedPixels as CFData)!
let opaqueImage = CGImage(width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32,
                          bytesPerRow: bytesPerRow, space: colorSpace,
                          bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
                          provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)!
let encoded = NSMutableData()
let destination = CGImageDestinationCreateWithData(encoded, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(destination, opaqueImage, nil)
guard CGImageDestinationFinalize(destination),
      pixels(loadImage(encoded as Data, sideLength: width)) == resizedPixels else {
    fatalError("The exported icon must preserve every resized pixel.")
}
_ = loadImage(splashData, sideLength: width)

let outputs = [
    "Backword/Resources/Assets.xcassets/AppIcon.appiconset/intervls-icon.png",
    "web/public/brand/intervls-icon.png"
]
for output in outputs {
    try (encoded as Data).write(to: root.appendingPathComponent(output), options: .atomic)
}
let splashOutput = "Backword/Resources/Assets.xcassets/IntervlsSplashLogo.imageset/intervls-splash-logo.png"
try splashData.write(to: root.appendingPathComponent(splashOutput), options: .atomic)
let touchIcon = Process()
touchIcon.executableURL = URL(fileURLWithPath: "/usr/bin/sips")
touchIcon.arguments = ["-z", "180", "180", root.appendingPathComponent(outputs[0]).path,
                       "--out", root.appendingPathComponent("web/public/apple-touch-icon.png").path]
try touchIcon.run()
touchIcon.waitUntilExit()
guard touchIcon.terminationStatus == 0 else {
    fatalError("Could not export the Apple touch icon.")
}
guard try Data(contentsOf: sourceURL) == sourceData else {
    fatalError("The original icon source must remain unchanged.")
}
print("Installed the waveform icons and the original logo-and-lettering splash artwork.")
