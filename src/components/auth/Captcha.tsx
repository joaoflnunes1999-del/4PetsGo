import { useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { WebView as RNWebView, type WebViewMessageEvent } from 'react-native-webview';

import { captcha, TURNSTILE_SITE_KEY } from '@/features/security/captcha';
import { useLanguage } from '@/i18n';

// The library's props type collapses to `never` with React 19's types: the few props used here, typed by hand.
type Handle = { injectJavaScript(js: string): void };
const WebView = RNWebView as unknown as ComponentType<{
  ref?: Ref<Handle>;
  originWhitelist: string[];
  source: { html: string; baseUrl: string };
  onMessage: (e: WebViewMessageEvent) => void;
  style: object;
  scrollEnabled: boolean;
  javaScriptEnabled: boolean;
}>;

/**
 * Cloudflare Turnstile in the iPhone app (founder's request, 02/12/2026): the widget runs in a small WebView whose
 * page claims 4petsgo.com (a domain allowed for the site key). Managed mode: most of the time it solves itself;
 * when Cloudflare has a doubt, the member ticks a box. Its token goes to `captcha` (one Supabase call).
 */
const page = (sitekey: string, language: string) => `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer onload="go()" onerror="send({unavailable:true})"></script>
<style>html,body{margin:0;background:transparent;display:flex;justify-content:center}</style></head>
<body><div id="t"></div><script>
var id;
function send(m){window.ReactNativeWebView.postMessage(JSON.stringify(m))}
function go(){id=turnstile.render('#t',{sitekey:${JSON.stringify(sitekey)},language:${JSON.stringify(language)},theme:'light',
callback:function(t){send({token:t})},'expired-callback':function(){send({token:null})},'error-callback':function(){send({token:null})}});}
window.resetCaptcha=function(){if(id)turnstile.reset(id)};
</script></body></html>`;

/**
 * Only on the screen in view: a screen prepared in advance (UX law 9) or left behind in the stack has no widget,
 * so a single Turnstile ever feeds the token.
 */
export function Captcha() {
  return useIsFocused() ? <CaptchaWidget /> : null;
}

function CaptchaWidget() {
  const language = useLanguage();
  const view = useRef<Handle>(null);
  // Height of the widget: 0 while it solves itself, ~70 when Cloudflare shows its box.
  const [height] = useState(72);
  useEffect(() => captcha.onReset(() => view.current?.injectJavaScript('window.resetCaptcha && window.resetCaptcha(); true;')), []);
  if (!captcha.enabled || !TURNSTILE_SITE_KEY) return null;
  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { token?: string | null; unavailable?: boolean };
      if (m.unavailable) captcha.setUnavailable();
      else captcha.setToken(m.token ?? undefined);
    } catch {
      captcha.setToken(undefined);
    }
  };
  return (
    <View style={[styles.box, { height }]} testID="captcha">
      <WebView
        ref={view}
        originWhitelist={['*']}
        source={{ html: page(TURNSTILE_SITE_KEY, language), baseUrl: 'https://4petsgo.com' }}
        onMessage={onMessage}
        style={styles.web}
        scrollEnabled={false}
        javaScriptEnabled
      />
    </View>
  );
}

const styles = StyleSheet.create({ box: { width: '100%', overflow: 'hidden' }, web: { backgroundColor: 'transparent' } });
