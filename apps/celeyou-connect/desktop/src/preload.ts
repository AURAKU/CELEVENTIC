import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("celeYouConnect", {
  getStatus: () => ipcRenderer.invoke("celeyou:get-status"),
  getConfig: () => ipcRenderer.invoke("celeyou:get-config"),
  discover: () => ipcRenderer.invoke("celeyou:discover"),
  pair: (payload: { serverBaseUrl: string; workstationCode: string; pairingCode: string }) =>
    ipcRenderer.invoke("celeyou:pair", payload),
  reconnect: () => ipcRenderer.invoke("celeyou:reconnect"),
  openHub: () => ipcRenderer.invoke("celeyou:open-hub"),
  unpair: () => ipcRenderer.invoke("celeyou:unpair"),
  exportDiagnostics: () => ipcRenderer.invoke("celeyou:export-diagnostics"),
  onStatusChange: (cb: (snap: unknown) => void) => {
    const handler = (_ev: unknown, snap: unknown) => cb(snap);
    ipcRenderer.on("celeyou:status", handler);
    return () => ipcRenderer.removeListener("celeyou:status", handler);
  },
});
