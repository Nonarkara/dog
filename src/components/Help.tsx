/** Contextual help, positioned using the size of the rendered tip. */
import React, {useEffect, useId, useLayoutEffect, useRef, useState} from 'react';

export const Help:React.FC<{text:string;label?:string}>=({text,label='What is this?'})=>{
  const id=useId();
  const trigger=useRef<HTMLButtonElement>(null);
  const tip=useRef<HTMLSpanElement>(null);
  const touch=useRef(false);
  const [open,setOpen]=useState(false);

  useLayoutEffect(()=>{
    const button=trigger.current, bubble=tip.current;
    if(!open||!button||!bubble)return;
    const place=()=>{
      const anchor=button.getBoundingClientRect();
      const {width,height}=bubble.getBoundingClientRect();
      const margin=8, gap=6;
      const below=anchor.bottom+gap, above=anchor.top-gap-height;
      const roomBelow=window.innerHeight-below;
      const roomAbove=anchor.top-gap;
      const preferred=height+margin<=roomBelow||roomBelow>=roomAbove?below:above;
      bubble.style.left=`${Math.max(margin,Math.min(anchor.right-width,window.innerWidth-width-margin))}px`;
      bubble.style.top=`${Math.max(margin,Math.min(preferred,window.innerHeight-height-margin))}px`;
    };
    place();
    const observer=new ResizeObserver(place);
    observer.observe(bubble);
    return()=>observer.disconnect();
  },[open]);

  useEffect(()=>{
    if(!open)return;
    const hide=(event:Event)=>{
      const target=event.target;
      if(target instanceof Node&&(trigger.current?.contains(target)||tip.current?.contains(target)))return;
      setOpen(false);
    };
    document.addEventListener('pointerdown',hide,true);
    window.addEventListener('scroll',hide,true);
    window.addEventListener('resize',hide);
    return()=>{
      document.removeEventListener('pointerdown',hide,true);
      window.removeEventListener('scroll',hide,true);
      window.removeEventListener('resize',hide);
    };
  },[open]);

  return <>
    <button ref={trigger} type="button" className="help-dot" aria-label={label} aria-describedby={open?id:undefined}
      onPointerEnter={event=>{if(event.pointerType==='mouse')setOpen(true);}}
      onPointerLeave={event=>{if(event.pointerType==='mouse'&&document.activeElement!==trigger.current)setOpen(false);}}
      onFocus={()=>{if(!touch.current)setOpen(true);}} onBlur={()=>{touch.current=false;setOpen(false);}}
      onPointerDown={event=>{touch.current=event.pointerType!=='mouse';}}
      onClick={event=>{event.stopPropagation();setOpen(value=>touch.current?!value:true);}}
      onKeyDown={event=>{touch.current=false;if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();setOpen(false);}}}>?</button>
    {open&&<span ref={tip} id={id} role="tooltip" className="help-tip">{text}</span>}
  </>;
};
