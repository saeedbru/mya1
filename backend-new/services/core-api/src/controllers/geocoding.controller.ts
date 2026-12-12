import { Request, Response, NextFunction } from 'express';

async function fetchNominatim(url: string, email: string) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  try {
    return await fetch(url, {
      headers: {
        'User-Agent': email
          ? `A1-Platform/${process.env.APP_NAME || 'core-api'} (${email})`
          : `A1-Platform/${process.env.APP_NAME || 'core-api'}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

class GeocodingController {
  async reverse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const lat = req.query.lat;
      const lon = req.query.lon;
      const email = process.env.NOMINATIM_EMAIL || process.env.VITE_NOMINATIM_EMAIL || '';

      if (!lat || !lon) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'lat and lon are required' });
        return;
      }

      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.searchParams.set('lat', String(lat));
      url.searchParams.set('lon', String(lon));
      url.searchParams.set('format', 'json');
      url.searchParams.set('addressdetails', '1');
      if (email) url.searchParams.set('email', email);

      const response = await fetchNominatim(url.toString(), email);

      if (!response.ok) {
        const text = await response.text();
        res.status(response.status).json({
          error: 'GEOCODING_ERROR',
          message: `Nominatim error: ${response.status}`,
          details: text,
        });
        return;
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      next(error);
    }
  }

  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = req.query.q;
      const email = process.env.NOMINATIM_EMAIL || process.env.VITE_NOMINATIM_EMAIL || '';

      if (!q || typeof q !== 'string') {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'q is required' });
        return;
      }

      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('format', 'json');
      url.searchParams.set('q', q);
      url.searchParams.set('limit', String(req.query.limit || '5'));
      url.searchParams.set('addressdetails', '1');
      if (email) url.searchParams.set('email', email);

      const response = await fetchNominatim(url.toString(), email);

      if (!response.ok) {
        const text = await response.text();
        res.status(response.status).json({
          error: 'GEOCODING_ERROR',
          message: `Nominatim error: ${response.status}`,
          details: text,
        });
        return;
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      next(error);
    }
  }
}

export default new GeocodingController();
