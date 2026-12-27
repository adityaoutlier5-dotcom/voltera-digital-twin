import {lazy,Suspense,type ComponentProps} from 'react';
import LiveProcess from './LiveProcess';
const Model=lazy(()=>import('./Plant'));

export default function PlantView(props:ComponentProps<typeof Model>){
 return <Suspense fallback={<>
  <LiveProcess frame={props.frame} running={props.running} connected={props.connected} inspect={props.onSelect} controls={props.feed}/>
  <div className="empty" role="status">Loading 3D equipment…</div>
 </>}><Model {...props}/></Suspense>;
}
