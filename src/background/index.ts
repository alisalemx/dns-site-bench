import { recordMeasurement } from "../shared/storage";
import type { PageMeasurement } from "../shared/types";

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type !== "dns-measurement") return;

  if (sender.tab?.incognito) return;

  const measurement = message.data as PageMeasurement;
  recordMeasurement(measurement).catch((err) => {
    console.error("Failed to record DNS measurement:", err);
  });
});
