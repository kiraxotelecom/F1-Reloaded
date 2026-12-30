// Kiraxo livery decal textures. Run from this folder: (car 17) swiftc decals17.swift -o d && ./d
import AppKit
import CoreImage
func rgb(_ r:Int,_ g:Int,_ b:Int,_ a:CGFloat=1)->NSColor{NSColor(srgbRed:CGFloat(r)/255,green:CGFloat(g)/255,blue:CGFloat(b)/255,alpha:a)}
let dark=rgb(42,10,94), mid=rgb(74,22,168), violet=rgb(128,44,205)
let P:CGFloat=600
func img(_ n:String)->NSImage{NSImage(contentsOfFile:n)!}
let bf=img("butterfly.png"), kv=img("kiravault_wordmark.png"), lm=img("lamara_clear.png"), em=img("kiraxo_emblem_v3.png")
func canvas(_ w:CGFloat,_ h:CGFloat,_ out:String,_ draw:()->Void){
  let r=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:Int(w*P),pixelsHigh:Int(h*P),bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
  NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:r); NSGraphicsContext.current!.imageInterpolation = .high; draw(); NSGraphicsContext.restoreGraphicsState()
  try! r.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"tex/17/"+out))}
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

// the dragon a little richer
let dr:NSImage={ let c=CIImage(contentsOf:URL(fileURLWithPath:"dragon.png"))!.applyingFilter("CIColorControls",parameters:["inputSaturation":1.18,"inputContrast":1.1,"inputBrightness":-0.02])
  let i=NSImage(size:c.extent.size); i.addRepresentation(NSCIImageRep(ciImage:c)); return i }(), gold=rgb(232,196,110)
let blue:NSImage={ let c=CIImage(contentsOf:URL(fileURLWithPath:"butterfly.png"))!.applyingFilter("CIHueAdjust",parameters:["inputAngle":-0.85])
  let i=NSImage(size:c.extent.size); i.addRepresentation(NSCIImageRep(ciImage:c)); return i }()
// the race number: heavy white figures, navy keyline, gold line outside it
func num(_ x:CGFloat,_ y:CGFloat,_ h:CGFloat,_ ang:CGFloat=0,_ tall:CGFloat=1){
  let f=NSFont(name:"HelveticaNeue-CondensedBlack",size:h*1.4*P) ?? NSFont.boldSystemFont(ofSize:h*1.4*P), path=NSBezierPath(); path.move(to:.zero)
  var gl=[CGGlyph](repeating:0,count:2); let ch=Array("17".utf16); CTFontGetGlyphsForCharacters(f,ch,&gl,2); path.append(withCGGlyphs:gl,count:2,in:f)
  let b=path.bounds
  NSGraphicsContext.saveGraphicsState(); let t=NSAffineTransform(); t.translateX(by:x*P,yBy:y*P); t.rotate(byDegrees:ang)
  let sk=NSAffineTransform(transform:AffineTransform(m11:1,m12:0,m21:0.14*tall,m22:tall,tX:0,tY:0)); t.prepend(sk as AffineTransform); t.translateX(by:-b.midX,yBy:-b.midY); t.concat(); path.lineJoinStyle = .round
  gold.setStroke(); path.lineWidth=h*0.125*P; path.stroke(); rgb(8,12,46).setStroke(); path.lineWidth=h*0.045*P; path.stroke(); NSColor.white.setFill(); path.fill(); NSGraphicsContext.restoreGraphicsState()}
for (name,flip) in [("side_r.png",false),("side_l.png",true)] {
  func X(_ y:CGFloat)->CGFloat{ (flip ? -y : y)+2.8 }
  canvas(5.6,1.2,name){
    NSGraphicsContext.saveGraphicsState()   // the dragon always looks towards the nose; placed as in the approved picture
    let t=NSAffineTransform(); t.translateX(by:X(0.95)*P,yBy:0.72*P); t.scaleX(by:flip ? -1 : 1,yBy:1); t.concat()
    let W=1.68*P, H=0.86*P; dr.draw(in:NSRect(x:-W/2,y:-H/2,width:W,height:H)); NSGraphicsContext.restoreGraphicsState()
    put(kv,X(0.72),0.30,0.74)
    let e=NSGradient(colors:[rgb(6,14,40),rgb(6,14,40),rgb(6,14,40,0)],atLocations:[0,0.62,1],colorSpace:.sRGB)!   // dark round the number, no box
    NSGraphicsContext.saveGraphicsState(); let q=NSAffineTransform(); q.translateX(by:X(1.60)*P,yBy:0.84*P); q.scaleX(by:1,yBy:0.85); q.concat(); e.draw(fromCenter:.zero,radius:0,toCenter:.zero,radius:0.30*P,options:[]); NSGraphicsContext.restoreGraphicsState()
    num(X(1.57),0.865,0.165)
    put(blue,X(0.37),0.985,0.13) }}
canvas(5.6,2,"top.png"){
  func X(_ y:CGFloat)->CGFloat{y+2.8}
  put(kv,X(-2.08),1.0,0.80); num(X(-1.33),1.0,0.20,-90,1.75) }
// rear wing: La' Mara on the end plates; Kira | Vault left and right of the pillar, on the upper flap, as seen from the front
for (tag,flip) in [("r",false),("l",true)] { let X=((flip ? -2.42 : 2.42) as CGFloat)+2.8
  canvas(5.6,1.2,"rw_\(tag).png"){ put(lm,X,0.84,0.32) } }
// one word of the wordmark, cut along the slanted gap between the a and the V
func half(_ green:Bool,_ x0:CGFloat,_ x1:CGFloat,_ cx:CGFloat,_ cy:CGFloat,_ w:CGFloat,_ h:CGFloat){
  let R=NSRect(x:(cx-w/2)*P,y:(cy-h/2)*P,width:w*P,height:h*P), X={(f:CGFloat)->CGFloat in R.minX+(f-x0)/(x1-x0)*R.width}, W=kv.size.width
  NSGraphicsContext.saveGraphicsState(); let c=NSBezierPath(), e=green ? R.maxX+1 : R.minX-1
  c.move(to:NSPoint(x:X(0.434),y:R.maxY)); c.line(to:NSPoint(x:X(0.460),y:R.minY)); c.line(to:NSPoint(x:e,y:R.minY)); c.line(to:NSPoint(x:e,y:R.maxY)); c.close(); c.addClip()
  kv.draw(in:R,from:NSRect(x:x0*W,y:0,width:(x1-x0)*W,height:kv.size.height),operation:.sourceOver,fraction:1); NSGraphicsContext.restoreGraphicsState() }
canvas(1.2,0.2,"rw_front.png"){ half(false,0.03,0.47,0.235,0.135,0.28,0.084); half(true,0.44,0.98,0.855,0.135,0.40,0.084) }
canvas(1.2,1.2,"rw_back.png"){ kv.draw(in:NSRect(x:0.32*P,y:0.908*P,width:0.56*P,height:0.0667*P),from:.zero,operation:.sourceOver,fraction:1) }   // the flap's back shows a 5 cm strip
for t in ["r","l"] { canvas(5.6,1.2,"fin_\(t).png"){ num((t=="l" ? -1.57 : 1.57)+2.8,0.865,0.165) } }
