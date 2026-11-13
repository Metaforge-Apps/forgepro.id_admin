import { apiRequest, isMockMode } from './apiClient';
import type {
  SuitStyleItem,
  CreateSuitStylePayload,
  UpdateSuitStylePayload,
  SuitCategory,
} from '../../controllers/style-controller/style.types';
import { INITIAL_SUIT_STYLES } from '../../controllers/style-controller/style.seed';
import { slugifyStyleId } from '../../controllers/style-controller/style.controller';

export interface BackendStyleDto {
  id: string;
  name: string;
  category: string;
  thumbnailUrl: string;
  prompt?: string;
  description?: string;
  aspectRatio?: string;
  status?: string;
  tags?: string[];
}

export const styleApi = {
  /**
   * GET /api/style/admin/get/all
   * Mengambil semua katalog template gaya jas dari server backend Cloud Run.
   */
  async getStyles(): Promise<SuitStyleItem[]> {
    if (isMockMode()) {
      return [...INITIAL_SUIT_STYLES];
    }

    let res;
    try {
      res = await apiRequest<BackendStyleDto[]>('/api/style/admin/get/all');
    } catch {
      res = await apiRequest<BackendStyleDto[]>('/api/style/get/all');
    }

    if (!Array.isArray(res.data) || res.data.length === 0) {
      return [...INITIAL_SUIT_STYLES];
    }

    return res.data.map((item) => {
      const seedMatch = INITIAL_SUIT_STYLES.find((s) => s.id === item.id);
      const category = (item.category as SuitCategory) || seedMatch?.category || 'Bisnis';

      return {
        id: item.id,
        name: item.name || seedMatch?.name || item.id,
        category,
        status: (item.status as 'Tayang' | 'Draf') || seedMatch?.status || 'Tayang',
        stats: seedMatch?.stats || '120 foto dibuat',
        count: seedMatch?.count ?? 120,
        image:
          item.thumbnailUrl ||
          seedMatch?.image ||
          '/images/templates/men/navy-eksekutif.jpg',
        description:
          item.description ||
          seedMatch?.description ||
          'Potret jas profesional AI dengan pencahayaan studio seimbang.',
        prompt: item.prompt || seedMatch?.prompt || '',
        aspectRatio:
          (item.aspectRatio as '3:4' | '9:16' | '1:1' | '16:9') ||
          seedMatch?.aspectRatio ||
          (category === 'Wanita' ? '9:16' : '3:4'),
        isPopular: seedMatch?.isPopular ?? false,
        isNew: seedMatch?.isNew ?? false,
        tags:
          item.tags && item.tags.length > 0
            ? item.tags
            : seedMatch?.tags && seedMatch.tags.length > 0
              ? seedMatch.tags
              : [category],
        updatedAt: seedMatch?.updatedAt || 'Tersinkron Cloud Run',
      };
    });
  },

  /**
   * POST /api/style/admin/create
   * Menambahkan template jas baru ke backend sesuai skema CreateStyleRequest Swagger.
   */
  async createStyle(payload: CreateSuitStylePayload): Promise<SuitStyleItem> {
    const styleId =
      slugifyStyleId(payload.id || payload.name) || `gaya-${Date.now()}`;
    const category: SuitCategory = payload.category || 'Bisnis';
    const tags =
      payload.tags && payload.tags.length > 0
        ? payload.tags.map((t) => t.trim()).filter(Boolean)
        : [category];

    if (isMockMode()) {
      return {
        id: styleId,
        name: payload.name,
        category,
        status: payload.status || 'Draf',
        stats: '0 foto dibuat',
        count: 0,
        image: payload.image || '/images/templates/men/navy-eksekutif.jpg',
        description: payload.description || '',
        prompt: payload.prompt || '',
        aspectRatio: payload.aspectRatio || '3:4',
        isPopular: Boolean(payload.isPopular),
        isNew: Boolean(payload.isNew),
        tags,
        updatedAt: 'Baru saja',
      };
    }

    const body = {
      id: styleId,
      name: payload.name.trim() || styleId,
      category,
      thumbnailUrl:
        payload.image?.trim() || '/images/templates/men/navy-eksekutif.jpg',
      prompt:
        payload.prompt?.trim() ||
        'Professional studio portrait headshot in formal suit attire.',
      description:
        payload.description?.trim() ||
        'Potret jas profesional AI dengan pencahayaan studio seimbang.',
      aspectRatio: payload.aspectRatio || (category === 'Wanita' ? '9:16' : '3:4'),
      status: payload.status || 'Tayang',
      tags: tags.length > 0 ? tags : [category],
    };

    await apiRequest<string>('/api/style/admin/create', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    return {
      id: styleId,
      name: body.name,
      category,
      status: (body.status as 'Tayang' | 'Draf') || 'Tayang',
      stats: '0 foto dibuat',
      count: 0,
      image: body.thumbnailUrl,
      description: body.description,
      prompt: body.prompt,
      aspectRatio: body.aspectRatio as '3:4' | '9:16' | '1:1' | '16:9',
      isPopular: Boolean(payload.isPopular),
      isNew: Boolean(payload.isNew),
      tags: body.tags,
      updatedAt: 'Baru saja',
    };
  },

  /**
   * PUT /api/style/admin/update
   * Memperbarui template jas by ID di backend sesuai skema UpdateStyleRequest Swagger.
   */
  async updateStyle(
    id: string,
    payload: UpdateSuitStylePayload,
    existing?: SuitStyleItem
  ): Promise<SuitStyleItem> {
    if (isMockMode()) {
      const found = existing || INITIAL_SUIT_STYLES.find((s) => s.id === id);
      if (!found) throw new Error('Style not found');
      return { ...found, ...payload };
    }

    const category: SuitCategory =
      (payload.category as SuitCategory) || existing?.category || 'Bisnis';
    const tags =
      payload.tags && payload.tags.length > 0
        ? payload.tags.map((t) => t.trim()).filter(Boolean)
        : existing?.tags && existing.tags.length > 0
          ? existing.tags
          : [category];

    const body = {
      id,
      name: (payload.name ?? existing?.name ?? id).trim(),
      category,
      thumbnailUrl:
        (payload.image ?? existing?.image ?? '/images/templates/men/navy-eksekutif.jpg').trim(),
      prompt:
        (payload.prompt ?? existing?.prompt ?? 'Professional studio portrait headshot.').trim(),
      description:
        (payload.description ?? existing?.description ?? 'Potret jas profesional AI.').trim(),
      aspectRatio: payload.aspectRatio ?? existing?.aspectRatio ?? '3:4',
      status: payload.status ?? existing?.status ?? 'Tayang',
      tags: tags.length > 0 ? tags : [category],
    };

    await apiRequest<string>('/api/style/admin/update', {
      method: 'PUT',
      body: JSON.stringify(body),
    });

    return {
      id,
      name: body.name,
      category,
      status: (body.status as 'Tayang' | 'Draf') || 'Tayang',
      stats: existing?.stats || '120 foto dibuat',
      count: existing?.count ?? 120,
      image: body.thumbnailUrl,
      description: body.description,
      prompt: body.prompt,
      aspectRatio: body.aspectRatio as '3:4' | '9:16' | '1:1' | '16:9',
      isPopular: Boolean(payload.isPopular ?? existing?.isPopular),
      isNew: Boolean(payload.isNew ?? existing?.isNew),
      tags: body.tags,
      updatedAt: 'Baru saja',
    };
  },

  /**
   * DELETE /api/style/admin/delete/{id}
   * Menghapus template jas dari database backend.
   */
  async deleteStyle(id: string): Promise<boolean> {
    if (isMockMode()) {
      return true;
    }
    await apiRequest<string>(`/api/style/admin/delete/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return true;
  },
};

export default styleApi;
