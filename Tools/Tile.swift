import AppKit
// The iconset uses a consistent tile mask at every macOS icon size.
let src=NSImage(contentsOfFile:CommandLine.arguments[1])!
let dim=CGFloat(1024)
let size=NSSize(width:dim,height:dim)
let out=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:1024,pixelsHigh:1024,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
NSGraphicsContext.saveGraphicsState()
let ctx=NSGraphicsContext(bitmapImageRep:out)!
NSGraphicsContext.current=ctx
ctx.imageInterpolation = .high
NSBezierPath(roundedRect:NSRect(x:79,y:77,width:860,height:865),xRadius:208,yRadius:208).addClip()
src.draw(in:NSRect(origin:.zero,size:size))
NSGraphicsContext.restoreGraphicsState()
try out.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:CommandLine.arguments[2]))
