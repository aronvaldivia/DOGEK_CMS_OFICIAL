import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVariantMatrix,
  buildWhatsappUrl,
  calculateDiscountPercent,
  calculateOrderItemsTotal,
  findDuplicateCustomer,
  findOversizedInlineImages,
  formatCurrency,
  formatDateTime,
  generateOrderCode,
  isNumericSize,
  isSafeAssetUrl,
  isSnapshotPopulated,
  normalizeSheetPhone,
  reassignProductsForCategoryDeletion,
  slugify,
  validateSheetSchemaStructure,
} from './cmsLogic';
import { MASTER_TEMPLATE_SHEETS } from '../services/templates/masterTemplate';
import type { Customer, Product, ProductVariant } from '../types/cms';

test('slugify removes accents and normalizes spacing', () => {
  assert.equal(slugify('Chaqueta Técnica Verde Menta'), 'chaqueta-tecnica-verde-menta');
  assert.equal(slugify('  Más vendido!  '), 'mas-vendido');
});

test('calculateDiscountPercent returns rounded percentage only when discounted', () => {
  assert.equal(calculateDiscountPercent(45, 50), 10);
  assert.equal(calculateDiscountPercent(60, 50), 0);
  assert.equal(calculateDiscountPercent(60, null), 0);
});

test('generateOrderCode increments sequence for matching year', () => {
  const existing = [{ code: 'ORD-2026-0001' }, { code: 'ORD-2026-0007' }, { code: 'ORD-2025-0099' }];
  assert.equal(generateOrderCode(existing, 2026), 'ORD-2026-0008');
  assert.equal(generateOrderCode([], 2026), 'ORD-2026-0001');
});

test('calculateOrderItemsTotal computes accurate rounded totals', () => {
  assert.equal(
    calculateOrderItemsTotal([
      { quantity: 2, unitPrice: 47.55 },
      { quantity: 1, unitPrice: 120 },
    ]),
    215.1
  );
  assert.equal(calculateOrderItemsTotal([{ quantity: -1, unitPrice: 50 }]), 0);
});

test('findDuplicateCustomer matches normalized email or phone', () => {
  const customers: Customer[] = [
    {
      id: 'cus_1',
      fullName: 'Lucía Paredes',
      email: 'lucia@ejemplo.com',
      phone: '+52 55 1234 5678',
      address: '',
      city: 'CDMX',
      notes: '',
      createdAt: '',
      updatedAt: '',
    },
  ];
  assert.equal(findDuplicateCustomer(customers, { email: '  LUCIA@EJEMPLO.COM ' })?.id, 'cus_1');
  assert.equal(findDuplicateCustomer(customers, { phone: '+525512345678' })?.id, 'cus_1');
  assert.equal(findDuplicateCustomer(customers, { email: 'lucia@ejemplo.com' }, 'cus_1'), undefined);
  assert.equal(findDuplicateCustomer(customers, { email: 'nueva@ejemplo.com' }), undefined);
});

test('buildVariantMatrix preserves existing stock when regenerating combinations', () => {
  const existing: ProductVariant[] = [
    {
      id: 'var_keep',
      productId: 'prd_1',
      colorName: 'Menta',
      colorHex: '#BCE0C5',
      size: 'M',
      sku: 'PUF-MEN-M',
      stock: 14,
      active: true,
    },
  ];
  const matrix = buildVariantMatrix(
    'prd_1',
    'PUF',
    [
      { id: 'c1', name: 'Menta', hex: '#A5D8B2' },
      { id: 'c2', name: 'Carbón', hex: '#2B2E31' },
    ],
    ['S', 'M'],
    existing
  );
  assert.equal(matrix.length, 4);
  const kept = matrix.find((v) => v.colorName === 'Menta' && v.size === 'M');
  assert.equal(kept?.id, 'var_keep');
  assert.equal(kept?.stock, 14);
  assert.equal(kept?.colorHex, '#A5D8B2');
});

test('reassignProductsForCategoryDeletion moves products safely', () => {
  const sample = [
    { id: 'p1', categoryId: 'cat_old', subcategoryId: 'sub_1' },
    { id: 'p2', categoryId: 'cat_other', subcategoryId: 'cat_old' },
  ] as Product[];
  const result = reassignProductsForCategoryDeletion(sample, 'cat_old', 'cat_new');
  assert.equal(result[0].categoryId, 'cat_new');
  assert.equal(result[0].subcategoryId, null);
  assert.equal(result[1].categoryId, 'cat_other');
  assert.equal(result[1].subcategoryId, null);
});

test('MASTER_TEMPLATE_SHEETS defines all 11 mandatory tabs and validator works', () => {
  assert.equal(MASTER_TEMPLATE_SHEETS.length, 11);
  const names = MASTER_TEMPLATE_SHEETS.map((s) => s.name);
  assert.equal(validateSheetSchemaStructure(names, MASTER_TEMPLATE_SHEETS).valid, true);
  const missingResult = validateSheetSchemaStructure(['Products', 'Categories'], MASTER_TEMPLATE_SHEETS);
  assert.equal(missingResult.valid, false);
  assert.equal(missingResult.missingTabs.length, 9);
});

test('isSafeAssetUrl blocks javascript and unsafe schemes', () => {
  assert.equal(isSafeAssetUrl('https://res.cloudinary.com/demo/image/upload/sample.jpg'), true);
  assert.equal(isSafeAssetUrl('/src/assets/images/product.jpg'), true);
  assert.equal(isSafeAssetUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAssetUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeAssetUrl('//evil.example.com/a.jpg'), false);
});

test('buildWhatsappUrl normalizes Peruvian numbers and encodes message safely', () => {
  assert.equal(
    buildWhatsappUrl('991614874', 'Hola, quiero talla M'),
    'https://wa.me/51991614874?text=Hola%2C%20quiero%20talla%20M'
  );
  assert.equal(
    buildWhatsappUrl('+51 991 614 874', 'Consulta'),
    'https://wa.me/51991614874?text=Consulta'
  );
  assert.equal(buildWhatsappUrl('', 'Hola'), '');
  assert.equal(buildWhatsappUrl('123', 'Hola'), '');
});

test('formatCurrency formats Peruvian soles cleanly', () => {
  assert.equal(formatCurrency(179.5, 'S/'), 'S/ 179.50');
  assert.equal(formatCurrency(47.55, '$'), '$47.55');
});

test('formatDateTime formats UTC timestamps in America/Lima timezone', () => {
  const formatted = formatDateTime('2026-12-26T20:00:00.000Z');
  assert.ok(formatted.includes('15:00') || formatted.includes('3:00'));
});

test('isNumericSize distinguishes numeric sizes from letter sizes and works in buildVariantMatrix', () => {
  assert.equal(isNumericSize('30'), true);
  assert.equal(isNumericSize('38.5'), true);
  assert.equal(isNumericSize('M'), false);
  assert.equal(isNumericSize('XL'), false);
  assert.equal(isNumericSize('Única'), false);
  const matrix = buildVariantMatrix(
    'prd_2',
    'PNT',
    [{ id: 'c1', name: 'Negro', hex: '#111111' }],
    ['M', '32'],
    []
  );
  assert.equal(matrix.length, 2);
  assert.equal(matrix[0].size, 'M');
  assert.equal(matrix[1].size, '32');
  assert.equal(matrix[1].sku, 'PNT-NEG-32');
});

test('findOversizedInlineImages flags base64 images exceeding Sheets cell limit', () => {
  const bigDataUrl = `data:image/png;base64,${'A'.repeat(50000)}`;
  const smallDataUrl = 'data:image/png;base64,iVBORw0KGgo=';
  const externalUrl = 'https://res.cloudinary.com/demo/image/upload/sample.jpg';
  const flagged = findOversizedInlineImages([
    { id: '1', alt: 'Grande', url: bigDataUrl },
    { id: '2', alt: 'Pequeña', url: smallDataUrl },
    { id: '3', alt: 'URL', url: externalUrl },
  ]);
  assert.equal(flagged.length, 1);
  assert.equal(flagged[0].id, '1');
});

test('isSnapshotPopulated detects empty vs populated remote sheets', () => {
  assert.equal(
    isSnapshotPopulated({
      products: [],
      categories: [],
      tags: [],
      customers: [],
      inquiries: [],
      orders: [],
    }),
    false
  );
  assert.equal(
    isSnapshotPopulated({
      products: [{ id: 'p1' } as Product],
      categories: [],
      tags: [],
      customers: [],
      inquiries: [],
      orders: [],
    }),
    true
  );
});

test('normalizeSheetPhone removes plus sign and spaces for Sheets compatibility', () => {
  assert.equal(normalizeSheetPhone('+51 991 614 874'), '51991614874');
  assert.equal(normalizeSheetPhone('51-987-341-902'), '51987341902');
  assert.equal(normalizeSheetPhone(''), '');
});

