import { apiRequest, isMockMode } from './apiClient';
import type {
  PricingPackageItem,
  CreatePackagePayload,
  UpdatePackagePayload,
  PackageTier,
} from '../../controllers/package-controller/package.types';
import { INITIAL_PACKAGES, formatRupiah } from '../../controllers/package-controller/package.controller';

export interface BackendPackageDto {
  id: string;
  name: string;
  productId: string;
  shortDescription?: string;
  price: number;
  originalPrice?: number;
  userCount?: number;
  creditCount?: number;
  costPerGeneration?: number;
  features?: string[];
}

function resolveTier(item: BackendPackageDto): PackageTier {
  const pid = (item.productId || '').toLowerCase();
  const nm = (item.name || '').toLowerCase();
  if (pid.includes('eksklusif') || nm.includes('eksklusif')) return 'eksklusif';
  if (pid.includes('profesional') || nm.includes('profesional')) return 'profesional';
  return 'esensial';
}

export const packageApi = {
  /**
   * GET /api/package/admin/get/all
   * Mengambil seluruh daftar paket & harga dari server backend Cloud Run.
   */
  async getPackages(): Promise<PricingPackageItem[]> {
    if (isMockMode()) {
      return [...INITIAL_PACKAGES];
    }

    let res;
    try {
      res = await apiRequest<BackendPackageDto[]>('/api/package/admin/get/all');
    } catch {
      res = await apiRequest<BackendPackageDto[]>('/api/package/get/all');
    }

    if (!Array.isArray(res.data) || res.data.length === 0) {
      return [...INITIAL_PACKAGES];
    }

    return res.data.map((item, index) => {
      const tier = resolveTier(item);
      const seedMatch = INITIAL_PACKAGES.find((p) => p.tier === tier);
      const priceVal = item.price || seedMatch?.priceValue || 59000;
      const isFeatured = seedMatch ? seedMatch.isFeatured : tier === 'profesional';

      return {
        id: item.id,
        tier,
        name: item.name || seedMatch?.name || 'Paket',
        tag: isFeatured ? 'Paling diminati' : 'Paket aktif',
        status: 'Tayang',
        priceValue: priceVal,
        price: formatRupiah(priceVal),
        sku: item.productId || seedMatch?.sku || `forgepro_${tier}`,
        photoCount: seedMatch?.photoCount || 24,
        creditAmount: item.creditCount || seedMatch?.creditAmount || 100,
        maxTemplates: seedMatch?.maxTemplates || 1,
        priceSub: 'referensi · sekali beli',
        description:
          item.shortDescription ||
          seedMatch?.description ||
          'Paket foto studio AI profesional siap unduh.',
        features:
          item.features && item.features.length > 0
            ? item.features
            : seedMatch?.features || [
                '24 hasil foto AI resolusi tinggi',
                '100 kredit AI',
                'Pilihan 1 template jas',
              ],
        extraBenefits: seedMatch?.extraBenefits || '',
        accessDuration: seedMatch?.accessDuration || '14 hari',
        displayOrder: seedMatch?.displayOrder || index + 1,
        salesShare: seedMatch?.salesShare || (isFeatured ? '54%' : '23%'),
        isFeatured,
      };
    });
  },

  /**
   * POST /api/package/admin/create
   * Membuat paket baru di server backend sesuai skema CreatePackageRequest Swagger.
   */
  async createPackage(payload: CreatePackagePayload): Promise<PricingPackageItem> {
    if (isMockMode()) {
      return {
        id: `pkg-${payload.tier}`,
        tier: payload.tier,
        name: payload.name,
        tag: payload.isFeatured ? 'Paling diminati' : 'Paket aktif',
        status: payload.status || 'Tayang',
        priceValue: payload.priceValue,
        price: formatRupiah(payload.priceValue),
        sku: payload.sku,
        photoCount: payload.photoCount,
        creditAmount: payload.creditAmount,
        maxTemplates: payload.maxTemplates,
        priceSub: 'referensi · sekali beli',
        description: payload.description,
        features: [`${payload.photoCount} hasil foto AI resolusi tinggi`],
        extraBenefits: payload.extraBenefits,
        accessDuration: payload.accessDuration,
        displayOrder: payload.displayOrder,
        salesShare: '0%',
        isFeatured: Boolean(payload.isFeatured),
      };
    }

    const priceVal = Math.max(1, payload.priceValue || 59000);
    const features = [
      `${payload.photoCount || 12} Hasil Foto AI Resolusi Tinggi`,
      `${payload.creditAmount || 100} Kredit AI Bawaan`,
      `Pilihan ${payload.maxTemplates || 1} Template Gaya Jas`,
      `Masa Akses Unduh Cloud ${payload.accessDuration || '14 hari'}`,
    ];

    const body = {
      name: payload.name.trim() || 'Paket Baru',
      productId: payload.sku.trim() || `forgepro_${payload.tier}`,
      shortDescription:
        payload.description.trim() ||
        `${payload.creditAmount || 100} Kredit AI (hingga ${payload.photoCount || 12} foto).`,
      price: priceVal,
      originalPrice: Math.round(priceVal * 1.35),
      userCount: 1,
      creditCount: Math.max(1, payload.creditAmount || 100),
      costPerGeneration: 2,
      features,
    };

    const res = await apiRequest<string>('/api/package/admin/create', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    const newId =
      typeof res.data === 'string' && res.data && res.data !== 'success'
        ? res.data
        : `pkg-${payload.tier}`;

    return {
      id: newId,
      tier: payload.tier,
      name: payload.name,
      tag: payload.isFeatured ? 'Paling diminati' : 'Paket aktif',
      status: payload.status || 'Tayang',
      priceValue: priceVal,
      price: formatRupiah(priceVal),
      sku: body.productId,
      photoCount: payload.photoCount,
      creditAmount: payload.creditAmount,
      maxTemplates: payload.maxTemplates,
      priceSub: 'referensi · sekali beli',
      description: body.shortDescription,
      features,
      extraBenefits: payload.extraBenefits,
      accessDuration: payload.accessDuration,
      displayOrder: payload.displayOrder,
      salesShare: '0%',
      isFeatured: Boolean(payload.isFeatured),
    };
  },

  /**
   * PUT /api/package/admin/update
   * Memperbarui data paket & harga di backend sesuai skema UpdatePackageRequest Swagger.
   */
  async updatePackage(
    id: string,
    payload: UpdatePackagePayload,
    existing?: PricingPackageItem
  ): Promise<PricingPackageItem> {
    if (isMockMode()) {
      const found = existing || INITIAL_PACKAGES.find((p) => p.id === id);
      if (!found) throw new Error('Package not found');
      return { ...found, ...payload };
    }

    const priceVal = Math.max(1, payload.priceValue ?? existing?.priceValue ?? 99000);
    const creditVal = Math.max(1, payload.creditAmount ?? existing?.creditAmount ?? 100);
    const photoVal = payload.photoCount ?? existing?.photoCount ?? 24;
    const maxTemplatesVal = payload.maxTemplates ?? existing?.maxTemplates ?? 1;
    const features =
      payload.features && payload.features.length > 0
        ? payload.features
        : existing?.features && existing.features.length > 0
          ? existing.features
          : [
              `${photoVal} Hasil Foto AI Resolusi Tinggi`,
              `${creditVal} Kredit AI Bawaan`,
              `Pilihan ${maxTemplatesVal} Template Gaya Jas`,
            ];

    const body = {
      id,
      name: (payload.name ?? existing?.name ?? 'Paket').trim(),
      productId: (payload.sku ?? existing?.sku ?? 'forgepro_profesional').trim(),
      shortDescription:
        (payload.description ?? existing?.description ?? '').trim() ||
        `${creditVal} Kredit AI (hingga ${photoVal} foto).`,
      price: priceVal,
      originalPrice: Math.round(priceVal * 1.35),
      userCount: 1,
      creditCount: creditVal,
      costPerGeneration: 2,
      features,
    };

    await apiRequest<string>('/api/package/admin/update', {
      method: 'PUT',
      body: JSON.stringify(body),
    });

    return {
      id,
      tier: existing?.tier || 'profesional',
      name: body.name,
      tag: (payload.isFeatured ?? existing?.isFeatured) ? 'Paling diminati' : 'Paket aktif',
      status: payload.status ?? existing?.status ?? 'Tayang',
      priceValue: priceVal,
      price: formatRupiah(priceVal),
      sku: body.productId,
      photoCount: photoVal,
      creditAmount: creditVal,
      maxTemplates: maxTemplatesVal,
      priceSub: 'referensi · sekali beli',
      description: body.shortDescription,
      features,
      extraBenefits: payload.extraBenefits ?? existing?.extraBenefits ?? '',
      accessDuration: payload.accessDuration ?? existing?.accessDuration ?? '14 hari',
      displayOrder: payload.displayOrder ?? existing?.displayOrder ?? 1,
      salesShare: existing?.salesShare || '50%',
      isFeatured: Boolean(payload.isFeatured ?? existing?.isFeatured),
    };
  },

  /**
   * DELETE /api/package/admin/delete/{id}
   * Menghapus paket dari server backend Cloud Run.
   */
  async deletePackage(id: string): Promise<boolean> {
    if (isMockMode()) {
      return true;
    }
    await apiRequest<string>(`/api/package/admin/delete/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return true;
  },
};

export default packageApi;
