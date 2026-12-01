import { Router, Response } from 'express';
import { generateCaptcha, verifyCaptcha } from '../services/captcha.service';

const router = Router();

router.get('/captcha', async (_req, res: Response) => {
  try {
    const data = await generateCaptcha();
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('X-Captcha-Id', data.id);
    res.send(data.svg);
  } catch (error) {
    console.error('Captcha generation failed:', error);
    res.status(500).json({ error: 'CAPTCHA_ERROR', message: 'Failed to generate CAPTCHA' });
  }
});

router.post('/captcha/verify', async (req, res: Response) => {
  try {
    const { id, answer } = req.body || {};
    const result = await verifyCaptcha(id, answer);
    if (!result.ok) {
      res.status(400).json({ error: 'INVALID_CAPTCHA', message: result.message });
      return;
    }
    res.json({ ok: true, message: 'CAPTCHA verified' });
  } catch (error) {
    console.error('Captcha verification failed:', error);
    res.status(500).json({ error: 'CAPTCHA_ERROR', message: 'Failed to verify CAPTCHA' });
  }
});

export default router;
