declare const chrome: any;

let currentSession: any = null;

const getDateKey = (ts = Date.now()) =>
  new Date(ts).toISOString().slice(0, 10);

const extractDomain = (url: string) => {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
};

async function endSession() {
  if (!currentSession) return;

  const end = Date.now();
  const durationMs = end - currentSession.startTime;

  if (durationMs < 1000) {
    currentSession = null;
    return;
  }

  const dateKey = getDateKey(currentSession.startTime);

  const record = {
    domain: currentSession.domain,
    url: currentSession.url,
    start: currentSession.startTime,
    end,
    durationMs
  };

  const { sessions = {} } = await chrome.storage.local.get("sessions");
  sessions[dateKey] = sessions[dateKey] || [];
  sessions[dateKey].push(record);

  await chrome.storage.local.set({ sessions });
  currentSession = null;
}

function startSession(tab: any) {
  if (!tab?.url || !tab.active) return;

  const domain = extractDomain(tab.url);
  if (!domain) return;

  currentSession = {
    tabId: tab.id,
    windowId: tab.windowId,
    url: tab.url,
    domain,
    startTime: Date.now()
  };
}

/* Events */

chrome.tabs.onActivated.addListener(async ({ tabId }: { tabId: number }) => {
  await endSession();
  const tab = await chrome.tabs.get(tabId);
  const win = await chrome.windows.get(tab.windowId);
  if (win.focused) startSession(tab);
});

chrome.tabs.onUpdated.addListener(async (tabId: number, changeInfo: any, tab: any) => {
  if (changeInfo.url && currentSession?.tabId === tabId) {
    await endSession();
    startSession(tab);
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId: number) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    await endSession();
    return;
  }

  await endSession();
  const [tab] = await chrome.tabs.query({ active: true, windowId });
  if (tab) startSession(tab);
});

chrome.idle.setDetectionInterval(60);

chrome.idle.onStateChanged.addListener(async (state: "active" | "idle" | "locked") => {
  if (state !== "active") {
    await endSession();
  } else {
    const [tab] = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true
    });
    if (tab) startSession(tab);
  }
});
