import { EngineError } from './engine.js';

export async function testConnection({ settings, engine }) {
  try {
    const [translation] = await engine.translate(['Hello'], settings.webTargetLanguage);
    return { ok: true, message: `连接成功，“Hello” 译为“${translation}”。` };
  } catch (error) {
    if (error instanceof EngineError) return { ok: false, message: error.message };
    throw error;
  }
}
