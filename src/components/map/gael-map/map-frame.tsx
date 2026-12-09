import { useImperativeHandle, useRef, type ComponentType, type Ref } from 'react';
import { StyleSheet } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

import { MAP_BASE_URL } from './map-html';

/**
 * react-native-webview 14's class typings resolve props to `never` under React 19.3 types;
 * re-type the component with its own public props (runtime is unchanged).
 */
const NativeWebView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;

export interface MapFrameHandle {
  /** Deliver one JSON message to the page. */
  send: (json: string) => void;
}

export interface MapFrameProps {
  ref?: Ref<MapFrameHandle>;
  html: string;
  background: string;
  onMessage: (json: string) => void;
}

/** Only the inline document itself may load; every other navigation is blocked. */
const isOwnDocument = (url: string) =>
  url === 'about:blank' || url.startsWith(MAP_BASE_URL) || url.startsWith('data:');

/** Native host (Android): react-native-webview, available in Expo Go. */
export function MapFrame({ ref, html, background, onMessage }: MapFrameProps) {
  const webRef = useRef<WebView>(null);

  useImperativeHandle(ref, () => ({
    send: (json) => {
      // JSON is a valid JS expression; escape line separators that JSON allows but JS strings don't.
      const safe = json.replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
      webRef.current?.injectJavaScript(`window.__gael&&window.__gael.receive(${safe});true;`);
    },
  }));

  return (
    <NativeWebView
      ref={webRef}
      source={{ html, baseUrl: MAP_BASE_URL }}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={(req) => isOwnDocument(req.url)}
      setSupportMultipleWindows={false}
      javaScriptEnabled
      domStorageEnabled
      cacheEnabled
      androidLayerType="hardware"
      overScrollMode="never"
      scrollEnabled={false}
      bounces={false}
      nestedScrollEnabled={false}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      setBuiltInZoomControls={false}
      textZoom={100}
      allowsLinkPreview={false}
      mediaPlaybackRequiresUserAction
      onMessage={(e: WebViewMessageEvent) => onMessage(e.nativeEvent.data)}
      style={[StyleSheet.absoluteFill, { backgroundColor: background }]}
      containerStyle={{ backgroundColor: background }}
    />
  );
}
