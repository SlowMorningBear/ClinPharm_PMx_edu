import { useText } from '../i18n';
import React, { useEffect, useState } from 'react';

export function ResourceRecovery({ message, retry }: { message: string; retry?: () => void }) {
  const t = useText();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('offline', update);
    window.addEventListener('online', update);
    return () => {
      window.removeEventListener('offline', update);
      window.removeEventListener('online', update);
    };
  }, []);
  return (
    <section role="alert" className="rounded-2xl border border-amber-300 bg-white p-6 text-sm text-slate-800">
      <h2 className="font-bold">{online ? message : t('当前处于离线状态，请恢复网络后再试。', 'You’re offline. Reconnect and try again.')}</h2>
      <p className="my-3">{t("资源可能暂时不可用，或页面版本已过期。刷新会保留已保存的学习档案，未提交的编辑会丢失。", "The resource may be unavailable or out of date. Refreshing keeps your saved progress but discards unsaved edits.")}</p>
      <div className="flex flex-wrap gap-4 font-semibold text-blue-800">
        {retry && <button disabled={!online} onClick={retry}>{t("重试加载", "Try again")}</button>}
        <button disabled={!online} onClick={() => window.location.reload()}>{t("刷新获取最新版本", "Refresh page")}</button>
        <a href="#/catalog">{t("返回案例库", "Case library")}</a>
        <a href="#/map">{t("返回概览", "Home")}</a>
      </div>
    </section>
  );
}

// React.lazy caches rejected imports. A full reload uses the current asset
// manifest, while local data fetches get an explicit bounded retry below.
export class PageBoundary extends React.Component<{ children: React.ReactNode; routeKey: string },
  { failed: boolean; routeKey: string }> {
  state = { failed: false, routeKey: this.props.routeKey };
  static getDerivedStateFromError() { return { failed: true }; }
  static getDerivedStateFromProps(props: { routeKey: string }, state: { routeKey: string }) {
    return props.routeKey !== state.routeKey ? { routeKey: props.routeKey, failed: false } : null;
  }
  render() {
    return this.state.failed
      ? <UnavailablePage />
      : this.props.children;
  }
}

function UnavailablePage() {
  return <ResourceRecovery message={useText()('无法打开该页面或模拟器。', 'This page or simulator could not be opened.')} />;
}
