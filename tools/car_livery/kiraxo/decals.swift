// Kiraxo livery decal textures. Run from this folder: swiftc decals.swift -o /tmp/d && /tmp/d
import AppKit
func rgb(_ r:Int,_ g:Int,_ b:Int,_ a:CGFloat=1)->NSColor{NSColor(srgbRed:CGFloat(r)/255,green:CGFloat(g)/255,blue:CGFloat(b)/255,alpha:a)}
let dark=rgb(42,10,94), mid=rgb(74,22,168), violet=rgb(128,44,205)
let P:CGFloat=600
func img(_ n:String)->NSImage{NSImage(contentsOfFile:n)!}
let bf=img("butterfly.png"), kv=img("kiravault_wordmark.png"), lm=img("lamara_clear.png"), em=img("kiraxo_emblem_v3.png")
func canvas(_ w:CGFloat,_ h:CGFloat,_ out:String,_ draw:()->Void){
  let r=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:Int(w*P),pixelsHigh:Int(h*P),bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
  NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:r); NSGraphicsContext.current!.imageInterpolation = .high; draw(); NSGraphicsContext.restoreGraphicsState()
  try! r.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"tex/"+out))}
// centre, width in metres, rotation
func put(_ i:NSImage,_ x:CGFloat,_ y:CGFloat,_ w:CGFloat,_ ang:CGFloat=0){
  let W=w*P, H=W*i.size.height/i.size.width
  NSGraphicsContext.saveGraphicsState()
  let t=NSAffineTransform(); t.translateX(by:x*P,yBy:y*P); t.rotate(byDegrees:ang); t.concat()
  i.draw(in:NSRect(x:-W/2,y:-H/2,width:W,height:H)); NSGraphicsContext.restoreGraphicsState()}
func two(_ x:CGFloat,_ y:CGFloat,_ h:CGFloat,_ ang:CGFloat=0){
  let s=NSAttributedString(string:"2",attributes:[.font:NSFont(name:"Arial-BoldItalicMT",size:h*P)!,.foregroundColor:NSColor.white,.strokeColor:violet,.strokeWidth:-9]); let z=s.size()
  NSGraphicsContext.saveGraphicsState(); let t=NSAffineTransform(); t.translateX(by:x*P,yBy:y*P); t.rotate(byDegrees:ang); t.concat()
  s.draw(at:NSPoint(x:-z.width/2,y:-z.height/2)); NSGraphicsContext.restoreGraphicsState()}

// body sides: car y -2.8...2.8 (nose negative), height 0...1.2
let edge:[(CGFloat,CGFloat)]=[(-2.8,0.36),(-1.9,0.43),(-1.0,0.52),(-0.3,0.50),(0.4,0.45),(1.0,0.50),(1.6,0.66),(2.1,0.90),(2.8,1.12)]
for (name,flip) in [("side_r.png",false),("side_l.png",true)] {
  func X(_ y:CGFloat)->CGFloat{ (flip ? -y : y)+2.8 }
  func line(_ off:CGFloat)->NSBezierPath{
    let p=NSBezierPath(); let pts=edge.map{NSPoint(x:X($0.0)*P,y:($0.1+off)*P)}; p.move(to:pts[0])
    for i in 1..<pts.count { let a=pts[i-1],b=pts[i],m=(a.x+b.x)/2; p.curve(to:b,controlPoint1:NSPoint(x:m,y:a.y),controlPoint2:NSPoint(x:m,y:b.y)) }
    return p }
  canvas(5.6,1.2,name){
    let f=line(0); f.line(to:NSPoint(x:X(2.8)*P,y:0)); f.line(to:NSPoint(x:X(-2.8)*P,y:0)); f.close(); dark.setFill(); f.fill()
    for (off,w,c) in [(0.075,0.022,violet),(0.038,0.03,mid),(0.0,0.014,NSColor.white)] as [(CGFloat,CGFloat,NSColor)] { let l=line(off); l.lineWidth=w*P; c.setStroke(); l.stroke() }
    put(bf,X(0.98),0.76,0.82,flip ? 14 : -14)
    // swarm: (y, z, width, angle)
    let swarm:[(CGFloat,CGFloat,CGFloat,CGFloat)]=[(-1.85,0.50,0.11,-20),(-1.3,0.56,0.15,15),(-0.62,0.66,0.20,20),(-0.28,0.55,0.27,-18),(0.08,0.68,0.20,28),(0.22,0.52,0.14,-30),
      (0.42,0.80,0.15,12),(0.36,0.96,0.10,-15),(0.55,0.60,0.21,35),(0.62,0.99,0.11,22),(0.85,1.10,0.09,-25),(1.22,1.07,0.12,18),(1.45,0.48,0.16,-28),(1.66,0.57,0.12,30),(1.9,0.70,0.12,15),(2.08,1.0,0.08,-30),
      (0.30,0.62,0.07,40),(0.50,0.90,0.06,-35),(0.72,0.52,0.09,-12),(1.02,0.46,0.12,25),(1.25,0.55,0.08,-40),(1.48,0.90,0.10,-12),(1.40,1.04,0.07,35),(0.15,0.84,0.07,10),(-0.05,0.60,0.09,-8),(-0.45,0.72,0.10,-35),(1.78,0.52,0.07,-22),(0.68,1.06,0.06,40),(1.05,1.15,0.07,-10),(-0.9,0.58,0.09,18)]
    for (y,z,w,a) in swarm { put(bf,X(y),z,w,flip ? -a : a) }
    put(kv,X(0.74),0.33,0.82)
    two(X(1.56),0.84,0.22)
    put(em,X(0.30),0.86,0.11) }}
// body top: texture x = car y (nose -> tail), texture y = -car x (readable from car's +x side)
canvas(5.6,2,"top.png"){
  func X(_ y:CGFloat)->CGFloat{y+2.8}
  put(kv,X(-2.08),1.0,0.80); two(X(-1.40),1.0,0.24,-90)
  for (y,x,w,a) in [(-1.05,0.05,0.17,-80),(-0.80,-0.07,0.11,-110),(0.75,0.22,0.15,-60),(0.95,-0.24,0.17,-115),(1.35,0.06,0.13,-95)] as [(CGFloat,CGFloat,CGFloat,CGFloat)] { put(bf,X(y),1-x,w,a) } }
// front wing endplates (side), rear endplates (side), rear wing top + back
for (tag,flip) in [("r",false),("l",true)] {
  func X(_ y:CGFloat)->CGFloat{ (flip ? -y : y)+2.8 }
  canvas(5.6,1.2,"fw_\(tag).png"){ put(lm,X(-2.22),0.32,0.40) }
  canvas(5.6,1.2,"rw_\(tag).png"){ put(lm,X(2.42),0.84,0.30) } }
canvas(1.2,0.8,"rw_top.png"){ put(kv,0.6,0.4,0.96) }
canvas(1.2,1.2,"rw_back.png"){ kv.draw(in:NSRect(x:0.32*P,y:0.908*P,width:0.56*P,height:0.0667*P),from:.zero,operation:.sourceOver,fraction:1) }   // the flap's back shows a 5 cm strip
// numbers on the rear wing end plates, under La' Mara
for (tag,flip) in [("r",false),("l",true)] { let X=((flip ? -2.42 : 2.42) as CGFloat)+2.8
  canvas(5.6,1.2,"rw_\(tag).png"){ put(lm,X*P/P,0.84,0.30); two(X,0.68,0.16) } }
for (tag,flip) in [("r",false),("l",true)] { canvas(5.6,1.2,"fin_\(tag).png"){ two(((flip ? -1.45 : 1.45) as CGFloat)+2.8,0.84,0.20) } }
