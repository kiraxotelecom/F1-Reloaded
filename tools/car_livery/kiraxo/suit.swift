// Kiraxo pit crew suit: the Cadillac suit's panel layout, recoloured, its logos cleared, ours drawn in the same places.
// usage (from the repo root): swiftc -O tools/car_livery/kiraxo/suit.swift -o suit && ./suit
import AppKit
let N=1024, sp=CGColorSpace(name:CGColorSpace.sRGB)!
var buf=[UInt8](repeating:0,count:N*N*4)
let c=CGContext(data:&buf,width:N,height:N,bitsPerComponent:8,bytesPerRow:N*4,space:sp,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
func load(_ p:String)->CGImage{let i=NSImage(contentsOfFile:p)!;return i.cgImage(forProposedRect:nil,context:nil,hints:nil)!}
c.draw(load(CommandLine.arguments.count>1 ? CommandLine.arguments[1] : "cadillac.png"),in:CGRect(x:0,y:0,width:N,height:N))
let base=(9.0,40.0,56.0), panel=(96.0,58.0,172.0), trim=(34.0,196.0,192.0)
let boxes=[(405,125,520,205),(555,155,658,205),(678,118,718,152),(793,238,952,382),(580,368,715,432),(72,440,240,482),(72,484,140,500),(80,522,232,575),(76,692,114,714),(858,676,888,712),(800,740,852,842),(800,878,885,995),(636,370,674,410)]
// memory rows run top down, like the boxes
for y in 0..<N { for x in 0..<N { let k=(y*N+x)*4; var r=Double(buf[k]),g=Double(buf[k+1]),b=Double(buf[k+2])
  let logo=boxes.contains{x>=$0.0 && x<$0.2 && y>=$0.1 && y<$0.3}, lum=(r+g+b)/3, spread=max(r,g,b)-min(r,g,b)
  if logo && (lum>57 || spread>40) { r=49; g=51; b=58 }
  let l=(r+g+b)/3; var t:(Double,Double,Double)
  if l<30 { t=(l*0.7,l*0.8,l) } else if l<80 { let f=l/52.7; t=(base.0*f,base.1*f,base.2*f) }
  else if l<190 { let f=l/164; t=(panel.0*f,panel.1*f,panel.2*f) } else { let f=l/232; t=(trim.0*f,trim.1*f,trim.2*f) }
  buf[k]=UInt8(min(255,t.0)); buf[k+1]=UInt8(min(255,t.1)); buf[k+2]=UInt8(min(255,t.2)) } }
let fly=load("reference/ai/kiraxo_emblem_v3.png")
NSGraphicsContext.current=NSGraphicsContext(cgContext:c,flipped:false)
// centre (x, y from the top), height, angle in degrees anticlockwise
func word(_ s:String,_ x:Double,_ y:Double,_ h:Double,_ a:Double=0,_ col:NSColor = .white,_ w:Double=999){
  var f=NSFont(name:"Gotham-Black",size:h) ?? NSFont.boldSystemFont(ofSize:h)
  var at:[NSAttributedString.Key:Any]=[.font:f,.foregroundColor:col]; var sz=(s as NSString).size(withAttributes:at)
  if sz.width>w { f=NSFont(descriptor:f.fontDescriptor,size:h*w/sz.width)!; at[.font]=f; sz=(s as NSString).size(withAttributes:at) }
  c.saveGState(); c.translateBy(x:x,y:Double(N)-y); c.rotate(by:a * .pi/180); (s as NSString).draw(at:NSPoint(x:-sz.width/2,y:-sz.height/2),withAttributes:at); c.restoreGState() }
// the emblem sits on black: screened over the dark cloth, the black disappears
func emblem(_ x:Double,_ y:Double,_ w:Double,_ a:Double=0){ let h=w*Double(fly.height)/Double(fly.width)
  c.saveGState(); c.translateBy(x:x,y:Double(N)-y); c.rotate(by:a * .pi/180); c.setBlendMode(.screen); c.draw(fly,in:CGRect(x:-w/2,y:-h/2,width:w,height:h)); c.restoreGState() }
let mint=NSColor(srgbRed:0.36,green:0.9,blue:0.84,alpha:1)
// back of the suit
emblem(871,268,104); word("KIRAXO",871,322,30,0,.white,140); word("KiraVault",871,362,24,0,mint,140)
// front
emblem(105,456,54); word("La' Mara",206,460,13); word("MINDSTRIKE",105,492,9)
word("KIRAXO",155,540,30,0,.white,138); word("MOTORSPORTS",155,564,13,0,mint,138)
word("KV",94,703,17); word("KV",873,694,15,55)
// sleeves and legs
word("KIRAXO",462,166,24,-23,.white,112); emblem(653,389,56)
word("KIRAXO",842,936,24,-67,.white,112)
for (i,s) in ["KiraVault","La' Mara","MindStrike"].enumerated(){ word(s,831,771+Double(i)*21,9); word(s,628-Double(i)*21,180,9,-85) }
try! NSBitmapImageRep(cgImage:c.makeImage()!).representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"suit_out.png"))
