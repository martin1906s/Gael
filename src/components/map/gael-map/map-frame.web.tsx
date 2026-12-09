import { useEffect, useImperativeHandle, useRef } from 'react';

import type { MapFrameProps } from './map-frame';

export type { MapFrameHandle, MapFrameProps } from './map-frame';

/** Web host: a sandboxed iframe speaking the same protocol through window.postMessage. */
export function MapFrame({ ref, html, background, onMessage }: MapFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useImperativeHandle(ref, () => ({
    send: (json) => frameRef.current?.contentWindow?.postMessage({ __gaelIn: json }, '*'),
  }));

  useEffect(() => {
    const listener = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow) return;
      const data: unknown = e.data;
      if (data && typeof data === 'object' && '__gael' in data) {
        const payload = (data as { __gael: unknown }).__gael;
        if (typeof payload === 'string') onMessage(payload);
      }
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [onMessage]);

  return (
    <iframe
      ref={frameRef}
      title="Mapa"
      srcDoc={html}
      sandbox="allow-scripts allow-same-origin"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        border: 0,
        background,
      }}
    />
  );
}
