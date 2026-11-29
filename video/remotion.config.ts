import {Config} from '@remotion/cli/config';
import fs from 'fs';

// В облачной среде Claude Code браузер Remotion скачать нельзя — используем уже установленный Chromium.
const preinstalled = '/opt/pw-browsers/chromium';
if (fs.existsSync(preinstalled)) {
  Config.setBrowserExecutable(preinstalled);
}
