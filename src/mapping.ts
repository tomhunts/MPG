type Landmark = {x:number,y:number,visibility:number}
export type Point = {x:number,y:number,confidence:number}
const indices = [11,12,13,14,15,16,23,24] // anatomical L/R pairs, never sorted
export function mapPose(raw: Landmark[] = []) {
  const points = indices.map(i => {
    const p = raw[i]
    if (!p || !(p.visibility >= .5 && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)) return null
    return {x:1-p.x, y:p.y, confidence:p.visibility}
  })
  const tracking = points.every(Boolean) ? 'ok' : points.some(Boolean) ? 'partial' : 'lost'
  return {points,tracking}
}

// Apply the same coordinate convention to the raw camera image only.
export function previewTransform(width:number): [number,number,number,number,number,number] {
  return [-1,0,0,1,width,0]
}

type Hands = {
  landmarks: {x:number,y:number}[][]
  handedness: {categoryName:string,score:number}[][]
}

// Only confirmed hand detections drive gloves. Never invent a second hand from Pose.
export function handTracker(){
  let previous: (Point[] | null)[] = [null,null]
  return (body:Landmark[],hands:Hands)=>{
    const {points}=mapPose(body)
    const fingers:(Point[] | null)[]=[null,null]
    const candidates=hands.landmarks.map((joints,i)=>{
      const label=hands.handedness[i]?.[0]
      return {joints,label}
    }).sort((a,b)=>(b.label?.score??0)-(a.label?.score??0))
    for(const {joints,label} of candidates){
      if(!label || joints.length!==21 || !['Left','Right'].includes(label.categoryName)) continue
      const mapped=joints.map(p=>({x:1-p.x,y:p.y,confidence:label.score}))
      const wrist=mapped[0]
      if(wrist.x<0 || wrist.x>1 || wrist.y<0 || wrist.y>1) continue
      const distance=(p:Point)=>Math.hypot(p.x-wrist.x,p.y-wrist.y)
      if(fingers.some(hand=>hand && distance(hand[0])<.025 && Math.hypot(hand[9].x-mapped[9].x,hand[9].y-mapped[9].y)<.04)) continue
      let side=label.categoryName==='Left'?0:1
      // Resolve uncertain labels only with an unambiguous nearby track.
      if(label.score<.8){
        const near=previous.map(hand=>hand!==null && distance(hand[0])<.09)
        if(near[0]===near[1]) continue
        side=near[0]?0:1
      }
      if(!fingers[side]) fingers[side]=mapped
    }
    previous=fingers
    points[4]=fingers[0]?.[0]??null
    points[5]=fingers[1]?.[0]??null
    const tracking=points.every(Boolean)?'ok':points.some(Boolean)?'partial':'lost'
    return {points,tracking,fingers}
  }
}

export function combine(){
  const track=handTracker()
  let hands=track([],{landmarks:[],handedness:[]})
  let body=mapPose()
  let bt=-Infinity,ht=-Infinity
  return {
    pose(raw:Landmark[],time:number){body=mapPose(raw);bt=time},
    hand(raw:Hands,time:number){
      if(time-ht>500) track([],{landmarks:[],handedness:[]})
      hands=track([],raw)
      ht=time
    },
    read(mode:string,time:number){
      const points=time-bt<500?body.points.slice():mapPose().points
      const fingers=time-ht<500?hands.fingers:[null,null]
      if(mode!=='pose'){
        points[4]=fingers[0]?.[0]??null
        points[5]=fingers[1]?.[0]??null
      }
      const required=mode==='hand'?points.slice(4,6):points
      const tracking=mode==='camera'?'—':required.every(Boolean)?'ok':required.some(Boolean)?'partial':'lost'
      return {points,fingers,tracking,bt,ht}
    }
  }
}
