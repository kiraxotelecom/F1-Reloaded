// keys butterfly_src.png (green screen) into butterfly.png: despill, boost colour, crop
import AppKit
let s=NSBitmapImageRep(data:try! Data(contentsOf:URL(fileURLWithPath:"butterfly_src.png")))!
let w=s.pixelsWide,h=s.pixelsHigh
var px=[(CGFloat,CGFloat,CGFloat,CGFloat)](); var x0=w,x1=0,y0=h,y1=0
for y in 0..<h { for x in 0..<w {
  let c=s.colorAt(x:x,y:y)!.usingColorSpace(.deviceRGB)!; var r=c.redComponent,g=c.greenComponent,b=c.blueComponent
  let spill=g-max(r,b); let a=max(0,min(1,1-(spill-0.05)/0.25)); g=min(g,max(r,b))
  let l=(r+g+b)/3; func sat(_ v:CGFloat)->CGFloat{max(0,min(1,l+(v-l)*1.15))}
  r=sat(r);g=sat(g);b=sat(b); px.append((r,g,b,a))
  if a>0.5 { x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y) } }}
let o=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:x1-x0+1,pixelsHigh:y1-y0+1,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
for y in y0...y1 { for x in x0...x1 { let p=px[y*w+x]; o.setColor(NSColor(deviceRed:p.0,green:p.1,blue:p.2,alpha:p.3),atX:x-x0,y:y-y0) } }
try! o.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"butterfly.png"))
