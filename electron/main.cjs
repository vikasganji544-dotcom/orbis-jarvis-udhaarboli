const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { app, BrowserWindow, ipcMain, globalShortcut, screen, session } = require('electron');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

// Allow Neural TTS audio playback even when triggered via global hotkey while unfocused
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let mainWindow = null;
let currentMode = 'display';
let isLocked = false;
let lastFloatPosition = null;
let lastDisplayBounds = null;

const DISPLAY_WIDTH = 1100;
const DISPLAY_HEIGHT = 720;
const FLOAT_WIDTH = 200;
const FLOAT_HEIGHT = 220;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: DISPLAY_WIDTH,
    height: DISPLAY_HEIGHT,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL || (!app.isPackaged ? 'http://localhost:5173' : null);

  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function switchToFloatMode() {
  if (!mainWindow) return { mode: currentMode, locked: isLocked };

  if (currentMode === 'display') {
    lastDisplayBounds = mainWindow.getBounds();
  }

  currentMode = 'float';

  mainWindow.setResizable(true);
  mainWindow.setMinimumSize(FLOAT_WIDTH, FLOAT_HEIGHT);
  mainWindow.setMaximumSize(FLOAT_WIDTH, FLOAT_HEIGHT);
  mainWindow.setSize(FLOAT_WIDTH, FLOAT_HEIGHT);
  mainWindow.setResizable(false);

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  if (lastFloatPosition) {
    mainWindow.setPosition(lastFloatPosition.x, lastFloatPosition.y);
  } else {
    const { workArea } = screen.getPrimaryDisplay();
    const x = workArea.x + workArea.width - FLOAT_WIDTH - 24;
    const y = workArea.y + workArea.height - FLOAT_HEIGHT - 24;
    mainWindow.setPosition(x, y);
  }

  mainWindow.setMovable(!isLocked);
  return { mode: currentMode, locked: isLocked };
}

function switchToDisplayMode() {
  if (!mainWindow) return { mode: currentMode, locked: isLocked };

  if (currentMode === 'float') {
    const [x, y] = mainWindow.getPosition();
    lastFloatPosition = { x, y };
  }

  currentMode = 'display';
  isLocked = false;

  mainWindow.setMovable(true);
  mainWindow.setAlwaysOnTop(false);
  mainWindow.setVisibleOnAllWorkspaces(false);

  mainWindow.setResizable(true);
  mainWindow.setMaximumSize(4000, 4000);
  mainWindow.setMinimumSize(900, 600);

  if (lastDisplayBounds) {
    mainWindow.setBounds(lastDisplayBounds);
  } else {
    mainWindow.setSize(DISPLAY_WIDTH, DISPLAY_HEIGHT);
    mainWindow.center();
  }

  return { mode: currentMode, locked: isLocked };
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ['media', 'microphone', 'audioCapture'];
    callback(allowed.includes(permission));
  });

  createWindow();

  ipcMain.handle('jarvis:set-mode', (_event, mode) => {
    if (mode === 'float') {
      return switchToFloatMode();
    }
    return switchToDisplayMode();
  });

  ipcMain.handle('jarvis:set-locked', (_event, locked) => {
    isLocked = Boolean(locked);
    if (mainWindow) {
      mainWindow.setMovable(!isLocked);
    }
    return isLocked;
  });

  ipcMain.handle('jarvis:get-state', () => {
    return { mode: currentMode, locked: isLocked };
  });

  ipcMain.on('window:drag-move', (_event, { dx, dy }) => {
    if (!mainWindow || isLocked) return;
    const [x, y] = mainWindow.getPosition();
    mainWindow.setPosition(Math.round(x + dx), Math.round(y + dy));
  });

  ipcMain.handle('jarvis:minimize', () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.handle('jarvis:close', () => {
    if (mainWindow) mainWindow.close();
  });

  // Natural Indian Neural TTS via msedge-tts (free, no API key)
  ipcMain.handle('tts:speak', async (_event, payload) => {
    const { text, voiceId = 'hi-IN-SwaraNeural', rate = 1.1 } = payload || {};
    if (!text || !String(text).trim()) {
      return { ok: false, message: 'Empty text' };
    }

    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(String(text).trim(), { rate });
      const chunks = [];

      await new Promise((resolve, reject) => {
        audioStream.on('data', (chunk) => chunks.push(chunk));
        audioStream.on('end', resolve);
        audioStream.on('error', reject);
      });

      tts.close();
      const audioBase64 = Buffer.concat(chunks).toString('base64');
      return { ok: true, audioBase64, mimeType: 'audio/mpeg' };
    } catch (err) {
      try {
        tts.close();
      } catch {
        // Ignore close errors
      }
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Edge TTS failed',
      };
    }
  });

  // Native Electron Gemini Audio Processing IPC (Zero-Contamination Prompt + gemini-4-hydrogen)
  ipcMain.handle('gemini:process-audio', async (_event, payload) => {
    const {
      audioBase64,
      mimeType = 'audio/wav',
      customers = [],
      model = 'gemini-4-hydrogen',
      apiKeyOverride = '',
      preferredLanguage = 'auto',
      preferredScriptPrompt = 'detected language',
    } = payload || {};

    const apiKey = String(
      apiKeyOverride || process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || ''
    ).trim();

    if (!apiKey) {
      return {
        ok: false,
        error: 'MISSING_API_KEY',
        message: 'Gemini API key missing. Add GEMINI_API_KEY in .env or Settings.',
      };
    }

    if (!audioBase64) {
      return {
        ok: false,
        error: 'EMPTY_AUDIO',
        message: 'No audio data captured.',
      };
    }

    const customerNamesList = customers.map((c) => c.name).join(', ');
    const langRule =
      preferredLanguage === 'auto'
        ? 'Detect the spoken language and write spoken_reply (max 12 words) in that same language and native script.'
        : `ALWAYS write spoken_reply (max 12 words) ONLY in ${preferredScriptPrompt} (lang=${preferredLanguage}).`;

    const prompt = `Transcribe ONLY the exact words audible in the audio clip.
If the audio contains only silence, static, background noise, or unintelligible sound, you MUST return "transcript": "", "intent": "NO_SPEECH", and "confidence": 0. Never guess or invent words.
Resolve any mid-sentence numeric self-corrections and convert spoken Indian number words to digits.
${langRule}
Return STRICT JSON:
{"transcript":"string","intent":"LOG_CREDIT|LOG_PAYMENT|QUERY_BALANCE|LIST_OVERDUE|DAILY_SUMMARY|SEND_REMINDER|UNDO_LAST|WINDOW_CONTROL|NO_SPEECH|CLARIFY","customer_query":"string|null","amount_inr":number|null,"items":["string"],"due_date_text":"string|null","window_action":"float|expand|lock|unlock|null","detected_language":"hinglish|hindi|kannada|marathi|tamil|telugu|gujarati|bengali|english","confidence":0.0,"spoken_reply":"string"}
Intent mapping:
- Credit/ledger addition -> LOG_CREDIT
- Payment/cash received -> LOG_PAYMENT
- Today's total/daily summary -> DAILY_SUMMARY
- Who owes/overdue list -> LIST_OVERDUE
- Single customer balance -> QUERY_BALANCE
- Send payment reminder -> SEND_REMINDER
- Revert/undo previous entry -> UNDO_LAST
- Window float/expand/lock/unlock -> WINDOW_CONTROL
Known customers (match only if clearly spoken in audio): ${customerNamesList}`;

    try {
      const selectedModel = model || 'gemini-4-hydrogen';
      const cleanMimeType = (mimeType || 'audio/wav').split(';')[0];
      const thinkingConfig = selectedModel.startsWith('gemini-4')
        ? { thinkingLevel: 'low' }
        : { thinkingLevel: 'minimal' };

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        selectedModel
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inline_data: {
                    mime_type: cleanMimeType,
                    data: audioBase64,
                  },
                },
                { text: prompt },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.0,
            maxOutputTokens: 512,
            thinkingConfig,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        let detailedMsg = errText;
        try {
          const errJson = JSON.parse(errText);
          if (errJson?.error?.message) {
            detailedMsg = errJson.error.message;
          }
        } catch {
          // Keep raw errText
        }
        console.error(`[UdhaarBoli] Gemini API ${res.status} (${selectedModel}):`, detailedMsg);
        return {
          ok: false,
          error: `HTTP_${res.status}`,
          message: `Gemini API error (${res.status}): ${detailedMsg.slice(0, 180)}`,
        };
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        return {
          ok: false,
          error: 'EMPTY_RESPONSE',
          message: 'Gemini returned an empty response.',
        };
      }

      const parsed = JSON.parse(rawText);
      return { ok: true, result: parsed };
    } catch (err) {
      return {
        ok: false,
        error: 'NETWORK_OR_PARSE_ERROR',
        message: err instanceof Error ? err.message : 'Failed to process audio with Gemini.',
      };
    }
  });

  const registered = globalShortcut.register('CommandOrControl+Shift+Space', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('jarvis:toggle-listen');
    }
  });

  if (!registered) {
    console.warn('[UdhaarBoli] Failed to register global shortcut CommandOrControl+Shift+Space');
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
