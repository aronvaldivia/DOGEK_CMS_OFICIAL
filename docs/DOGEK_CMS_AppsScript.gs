/**
 * ============================================================================
 * DOGEK CMS — Backend Google Apps Script para instancia independiente
 * ============================================================================
 * Cada cliente tiene SU PROPIO Google Sheets en SU cuenta de Gmail.
 *
 * CÓMO INSTALAR:
 * 1. Abre un Google Sheets nuevo (vacío) en la cuenta de Gmail del cliente.
 * 2. Menú superior -> Extensiones -> Apps Script.
 * 3. Borra el contenido de Código.gs y pega TODO este archivo.
 * 4. Guarda (Ctrl+S).
 * 5. En el selector de funciones arriba, elige: inicializarEstructuraDOGEK
 *    y pulsa "Ejecutar" (te pedirá autorizar permisos la primera vez).
 *    -> Eso creará automáticamente las 11 pestañas, encabezados, formato,
 *       filtros, filas congeladas, etiquetas iniciales y Settings base.
 * 6. Ve a Configuración del proyecto (ícono engranaje a la izquierda) ->
 *    Propiedades del script -> Añadir propiedad:
 *      Nombre: DOGEK_API_SECRET
 *      Valor:  (una clave larga y segura que inventes, igual a la del .env)
 * 7. Pulsa "Implementar" -> "Nueva implementación":
 *      Tipo: Aplicación web
 *      Ejecutar como: Yo (el correo del cliente dueño de esta hoja)
 *      Quién tiene acceso: Cualquier usuario
 * 8. Copia la URL terminada en /exec y ponla en:
 *      GOOGLE_APPS_SCRIPT_URL
 *    y la clave en:
 *      GOOGLE_APPS_SCRIPT_SECRET
 * ============================================================================
 */

const SHEET_SCHEMAS = [
  {
    name: 'Products',
    pk: 'id',
    columns: [
      'id', 'sku', 'name', 'slug', 'description', 'categoryId', 'subcategoryId',
      'brand', 'price', 'previousPrice', 'discountLabel', 'gender', 'status',
      'featured', 'hasVariants', 'simpleStock', 'sizesJson', 'colorsJson',
      'material', 'features', 'careInstructions', 'sizeGuide', 'createdAt', 'updatedAt',
    ],
  },
  {
    name: 'Categories',
    pk: 'id',
    columns: ['id', 'name', 'slug', 'description', 'parentId', 'sortOrder', 'active', 'createdAt'],
  },
  {
    name: 'Variants',
    pk: 'id',
    columns: ['id', 'productId', 'colorName', 'colorHex', 'size', 'sku', 'stock', 'priceOverride', 'active'],
  },
  {
    name: 'ProductImages',
    pk: 'id',
    columns: ['id', 'productId', 'url', 'publicId', 'provider', 'alt', 'sortOrder', 'isPrimary', 'createdAt'],
  },
  {
    name: 'Tags',
    pk: 'id',
    columns: ['id', 'name', 'slug', 'tone', 'active'],
  },
  {
    name: 'ProductTags',
    pk: 'composite_product_tag',
    columns: ['productId', 'tagId', 'createdAt'],
  },
  {
    name: 'Customers',
    pk: 'id',
    columns: ['id', 'fullName', 'email', 'phone', 'address', 'city', 'notes', 'createdAt', 'updatedAt'],
  },
  {
    name: 'Inquiries',
    pk: 'id',
    columns: [
      'id', 'productId', 'productName', 'customerId', 'customerName', 'phone',
      'color', 'size', 'quantity', 'source', 'status', 'message', 'createdAt', 'updatedAt',
    ],
  },
  {
    name: 'Orders',
    pk: 'id',
    columns: [
      'id', 'code', 'customerId', 'customerName', 'phone', 'date', 'address',
      'paymentMethod', 'status', 'total', 'notes', 'inquiryId', 'createdAt', 'updatedAt',
    ],
  },
  {
    name: 'OrderItems',
    pk: 'id',
    columns: ['id', 'orderId', 'productId', 'productName', 'variantLabel', 'quantity', 'unitPrice', 'subtotal'],
  },
  {
    name: 'Settings',
    pk: 'key',
    columns: ['key', 'value', 'category', 'updatedAt'],
  },
];

const SCHEMA_BY_NAME = {};
SHEET_SCHEMAS.forEach(function (s) {
  SCHEMA_BY_NAME[s.name] = s;
});

/**
 * Crea un menú cómodo dentro de Google Sheets para inicializar o verificar las 11 pestañas.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('DOGEK CMS')
    .addItem('Inicializar / Verificar las 11 pestañas', 'inicializarEstructuraDOGEK')
    .addToUi();
}

/**
 * Ejecutar una vez al crear la hoja del cliente.
 * Nunca borra datos existentes si una pestaña ya tiene registros.
 */
function inicializarEstructuraDOGEK() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  try {
    ss.setSpreadsheetTimeZone('America/Lima');
  } catch (e) {
    Logger.log('No se pudo fijar la zona horaria America/Lima: ' + e);
  }
  const report = ensureAllSheets_(ss);

  // Semilla mínima de etiquetas comerciales si Tags está vacía
  const tagsSheet = ss.getSheetByName('Tags');
  if (tagsSheet && tagsSheet.getLastRow() === 1) {
    tagsSheet.getRange(2, 1, 5, 5).setValues([
      ['tag_new', 'Nuevo', 'nuevo', 'mint', true],
      ['tag_sale', 'Oferta', 'oferta', 'amber', true],
      ['tag_best', 'Más vendido', 'mas-vendido', 'slate', true],
      ['tag_excl', 'Exclusivo', 'exclusivo', 'indigo', true],
      ['tag_last', 'Últimas unidades', 'ultimas-unidades', 'rose', true],
    ]);
  }

  // Semilla mínima de Settings si Settings está vacía (configuración Perú)
  const settingsSheet = ss.getSheetByName('Settings');
  if (settingsSheet && settingsSheet.getLastRow() === 1) {
    const now = new Date().toISOString();
    const defaults = [
      ['storeName', ss.getName(), 'store', now],
      ['tagline', 'Catálogo administrado con DOGEK CMS', 'store', now],
      ['businessType', 'ropa', 'store', now],
      ['currency', 'PEN', 'store', now],
      ['currencySymbol', 'S/', 'store', now],
      ['whatsappNumber', '51991614874', 'store', now],
      ['city', 'Lima, Perú', 'store', now],
      ['businessHours', 'Lun – Sáb: 9:00 a.m. – 8:00 p.m.', 'store', now],
      ['lowStockThreshold', '5', 'inventory', now],
      [
        'enabledModules',
        JSON.stringify({
          products: true,
          categories: true,
          gallery: true,
          inquiries: true,
          orders: true,
          customers: true,
          inventory: true,
        }),
        'modules',
        now,
      ],
    ];
    settingsSheet.getRange(2, 1, defaults.length, 4).setValues(defaults);
  }

  // Eliminar la hoja por defecto "Hoja 1" / "Sheet1" si está vacía y no pertenece al esquema
  ['Hoja 1', 'Sheet1'].forEach(function (defaultName) {
    const sh = ss.getSheetByName(defaultName);
    if (sh && sh.getLastRow() === 0 && ss.getSheets().length > 1) {
      ss.deleteSheet(sh);
    }
  });

  Logger.log('DOGEK CMS inicializado: ' + JSON.stringify(report));
  return report;
}

function ensureAllSheets_(ss) {
  const report = [];
  SHEET_SCHEMAS.forEach(function (schema) {
    let sheet = ss.getSheetByName(schema.name);
    let action = 'ok';
    if (!sheet) {
      sheet = ss.insertSheet(schema.name);
      action = 'created';
    }

    const headerRange = sheet.getRange(1, 1, 1, schema.columns.length);
    const existingHeaders = headerRange.getValues()[0];
    const hasData = sheet.getLastRow() > 1;

    if (!hasData) {
      headerRange.setValues([schema.columns]);
      headerRange.setFontWeight('bold');
      headerRange.setBackground('#122915');
      headerRange.setFontColor('#95F09B');
      sheet.setFrozenRows(1);
      if (action === 'ok') action = 'headers_set';
    } else {
      const missing = schema.columns.filter(function (col, idx) {
        return String(existingHeaders[idx] || '').trim() !== col;
      });
      if (missing.length > 0) {
        action = 'header_mismatch';
      }
    }

    report.push({ sheet: schema.name, status: action, rows: Math.max(0, sheet.getLastRow() - 1) });
  });
  return report;
}

/* ========================= UTILIDADES ========================= */

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function verifySecret_(body) {
  const expected = PropertiesService.getScriptProperties().getProperty('DOGEK_API_SECRET');
  if (!expected) {
    throw new Error('DOGEK_API_SECRET no está definido en Propiedades del script.');
  }
  if (!body || String(body.secret || '') !== String(expected)) {
    throw new Error('Acceso no autorizado.');
  }
}

function toBool_(v) {
  if (typeof v === 'boolean') return v;
  const s = String(v || '').toLowerCase().trim();
  return s === 'true' || s === '1' || s === 'si' || s === 'sí';
}

function toNum_(v, fallback) {
  const n = Number(v);
  return isFinite(n) ? n : fallback;
}

function parseJsonSafe_(v, fallback) {
  if (v === null || v === undefined || v === '') return fallback;
  if (typeof v === 'object') return v;
  try {
    return JSON.parse(String(v));
  } catch (e) {
    return fallback;
  }
}

function readSheetObjects_(ss, sheetName) {
  const schema = SCHEMA_BY_NAME[sheetName];
  if (!schema) throw new Error('Pestaña no permitida: ' + sheetName);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, schema.columns.length).getValues();
  return rows
    .filter(function (row) {
      return row.some(function (cell) {
        return cell !== '' && cell !== null && cell !== undefined;
      });
    })
    .map(function (row) {
      const obj = {};
      schema.columns.forEach(function (col, i) {
        obj[col] = row[i] instanceof Date ? row[i].toISOString() : row[i];
      });
      return obj;
    });
}

function overwriteSheetObjects_(ss, sheetName, records) {
  const schema = SCHEMA_BY_NAME[sheetName];
  if (!schema) throw new Error('Pestaña no permitida: ' + sheetName);
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    ensureAllSheets_(ss);
    sheet = ss.getSheetByName(sheetName);
  }
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, schema.columns.length).clearContent();
  }
  if (!records || records.length === 0) return;

  const values = records.map(function (rec) {
    return schema.columns.map(function (col) {
      const v = rec[col];
      if (v === undefined || v === null) return '';
      if (typeof v === 'object') return JSON.stringify(v);
      return v;
    });
  });
  sheet.getRange(2, 1, values.length, schema.columns.length).setValues(values);
}

function upsertRow_(ss, sheetName, record) {
  const schema = SCHEMA_BY_NAME[sheetName];
  if (!schema) throw new Error('Pestaña no permitida: ' + sheetName);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Falta pestaña: ' + sheetName);

  const rowValues = schema.columns.map(function (col) {
    const v = record[col];
    if (v === undefined || v === null) return '';
    if (typeof v === 'object') return JSON.stringify(v);
    return v;
  });

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    sheet.getRange(2, 1, 1, schema.columns.length).setValues([rowValues]);
    return { status: 'inserted' };
  }

  const allValues = sheet.getRange(2, 1, lastRow - 1, schema.columns.length).getValues();
  let matchIdx = -1;

  if (schema.pk === 'composite_product_tag') {
    matchIdx = allValues.findIndex(function (r) {
      return String(r[0]) === String(record.productId) && String(r[1]) === String(record.tagId);
    });
  } else {
    const pkColIdx = schema.columns.indexOf(schema.pk);
    const pkVal = String(record[schema.pk] || '');
    matchIdx = allValues.findIndex(function (r) {
      return String(r[pkColIdx]) === pkVal;
    });
  }

  if (matchIdx >= 0) {
    sheet.getRange(matchIdx + 2, 1, 1, schema.columns.length).setValues([rowValues]);
    return { status: 'updated' };
  }
  sheet.getRange(lastRow + 1, 1, 1, schema.columns.length).setValues([rowValues]);
  return { status: 'inserted' };
}

function deleteRowByField_(ss, sheetName, fieldName, fieldValue) {
  const schema = SCHEMA_BY_NAME[sheetName];
  if (!schema) throw new Error('Pestaña no permitida: ' + sheetName);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  const colIdx = schema.columns.indexOf(fieldName);
  if (colIdx < 0) throw new Error('Columna no encontrada: ' + fieldName);

  const values = sheet.getRange(2, colIdx + 1, sheet.getLastRow() - 1, 1).getValues();
  let deleted = 0;
  // Borrar de abajo hacia arriba para no desplazar índices
  for (let i = values.length - 1; i >= 0; i--) {
    if (String(values[i][0]) === String(fieldValue)) {
      sheet.deleteRow(i + 2);
      deleted++;
    }
  }
  return deleted;
}

/* ========================= SERIALIZACIÓN SNAPSHOT ========================= */

function buildSnapshot_(ss) {
  const rawProducts = readSheetObjects_(ss, 'Products');
  const rawCategories = readSheetObjects_(ss, 'Categories');
  const rawVariants = readSheetObjects_(ss, 'Variants');
  const rawImages = readSheetObjects_(ss, 'ProductImages');
  const rawTags = readSheetObjects_(ss, 'Tags');
  const rawProductTags = readSheetObjects_(ss, 'ProductTags');
  const rawCustomers = readSheetObjects_(ss, 'Customers');
  const rawInquiries = readSheetObjects_(ss, 'Inquiries');
  const rawOrders = readSheetObjects_(ss, 'Orders');
  const rawOrderItems = readSheetObjects_(ss, 'OrderItems');
  const rawSettings = readSheetObjects_(ss, 'Settings');

  const tagIdsByProduct = {};
  rawProductTags.forEach(function (pt) {
    const pid = String(pt.productId || '');
    if (!pid) return;
    if (!tagIdsByProduct[pid]) tagIdsByProduct[pid] = [];
    tagIdsByProduct[pid].push(String(pt.tagId));
  });

  const products = rawProducts.map(function (p) {
    return {
      id: String(p.id),
      sku: String(p.sku || ''),
      name: String(p.name || ''),
      slug: String(p.slug || ''),
      description: String(p.description || ''),
      categoryId: String(p.categoryId || ''),
      subcategoryId: p.subcategoryId ? String(p.subcategoryId) : null,
      brand: String(p.brand || ''),
      price: toNum_(p.price, 0),
      previousPrice: p.previousPrice === '' || p.previousPrice === null ? null : toNum_(p.previousPrice, 0),
      discountLabel: String(p.discountLabel || ''),
      gender: String(p.gender || 'Mujer'),
      status: String(p.status || 'draft'),
      featured: toBool_(p.featured),
      hasVariants: toBool_(p.hasVariants),
      simpleStock: toNum_(p.simpleStock, 0),
      sizes: parseJsonSafe_(p.sizesJson, []),
      colors: parseJsonSafe_(p.colorsJson, []),
      tagIds: tagIdsByProduct[String(p.id)] || [],
      material: String(p.material || ''),
      features: String(p.features || ''),
      careInstructions: String(p.careInstructions || ''),
      sizeGuide: String(p.sizeGuide || ''),
      createdAt: String(p.createdAt || ''),
      updatedAt: String(p.updatedAt || ''),
    };
  });

  const settingsMap = {};
  rawSettings.forEach(function (row) {
    settingsMap[String(row.key)] = row.value;
  });

  const settings = {
    storeName: String(settingsMap.storeName || ss.getName()),
    tagline: String(settingsMap.tagline || ''),
    businessType: String(settingsMap.businessType || 'ropa'),
    currency: String(settingsMap.currency || 'PEN'),
    currencySymbol: String(settingsMap.currencySymbol || 'S/'),
    whatsappNumber: String(settingsMap.whatsappNumber || ''),
    contactEmail: String(settingsMap.contactEmail || ''),
    contactPhone: String(settingsMap.contactPhone || ''),
    address: String(settingsMap.address || ''),
    city: String(settingsMap.city || 'Lima, Perú'),
    instagramHandle: String(settingsMap.instagramHandle || ''),
    websiteUrl: String(settingsMap.websiteUrl || ''),
    businessHours: String(settingsMap.businessHours || ''),
    defaultSizeGuide: String(settingsMap.defaultSizeGuide || ''),
    lowStockThreshold: toNum_(settingsMap.lowStockThreshold, 5),
    cloudinaryCloudName: String(settingsMap.cloudinaryCloudName || ''),
    cloudinaryUploadPreset: String(settingsMap.cloudinaryUploadPreset || ''),
    adminProfileName: String(settingsMap.adminProfileName || ''),
    adminProfileRole: String(settingsMap.adminProfileRole || ''),
    adminProfileAvatarUrl: String(settingsMap.adminProfileAvatarUrl || ''),
  };

  const enabledModules = parseJsonSafe_(settingsMap.enabledModules, {
    products: true,
    categories: true,
    gallery: true,
    inquiries: true,
    orders: true,
    customers: true,
    inventory: true,
  });

  return {
    products: products,
    categories: rawCategories.map(function (c) {
      return {
        id: String(c.id),
        name: String(c.name || ''),
        slug: String(c.slug || ''),
        description: String(c.description || ''),
        parentId: c.parentId ? String(c.parentId) : null,
        sortOrder: toNum_(c.sortOrder, 1),
        active: toBool_(c.active),
        createdAt: String(c.createdAt || ''),
      };
    }),
    variants: rawVariants.map(function (v) {
      return {
        id: String(v.id),
        productId: String(v.productId),
        colorName: String(v.colorName || ''),
        colorHex: String(v.colorHex || '#CCCCCC'),
        size: String(v.size || ''),
        sku: String(v.sku || ''),
        stock: toNum_(v.stock, 0),
        priceOverride: v.priceOverride === '' ? undefined : toNum_(v.priceOverride, 0),
        active: toBool_(v.active),
      };
    }),
    productImages: rawImages.map(function (img) {
      return {
        id: String(img.id),
        productId: String(img.productId),
        url: String(img.url || ''),
        publicId: img.publicId ? String(img.publicId) : undefined,
        provider: String(img.provider || 'external_url'),
        alt: String(img.alt || ''),
        sortOrder: toNum_(img.sortOrder, 0),
        isPrimary: toBool_(img.isPrimary),
        createdAt: String(img.createdAt || ''),
      };
    }),
    tags: rawTags.map(function (t) {
      return {
        id: String(t.id),
        name: String(t.name || ''),
        slug: String(t.slug || ''),
        tone: String(t.tone || 'mint'),
        active: toBool_(t.active),
      };
    }),
    productTags: rawProductTags.map(function (pt) {
      return { productId: String(pt.productId), tagId: String(pt.tagId) };
    }),
    customers: rawCustomers.map(function (c) {
      return {
        id: String(c.id),
        fullName: String(c.fullName || ''),
        email: String(c.email || ''),
        phone: String(c.phone || ''),
        address: String(c.address || ''),
        city: String(c.city || ''),
        notes: String(c.notes || ''),
        createdAt: String(c.createdAt || ''),
        updatedAt: String(c.updatedAt || ''),
      };
    }),
    inquiries: rawInquiries.map(function (i) {
      return {
        id: String(i.id),
        productId: String(i.productId || ''),
        productName: String(i.productName || ''),
        customerId: i.customerId ? String(i.customerId) : null,
        customerName: String(i.customerName || ''),
        phone: String(i.phone || ''),
        color: String(i.color || ''),
        size: String(i.size || ''),
        quantity: toNum_(i.quantity, 1),
        source: String(i.source || 'WhatsApp'),
        status: String(i.status || 'received'),
        message: String(i.message || ''),
        createdAt: String(i.createdAt || ''),
        updatedAt: String(i.updatedAt || ''),
      };
    }),
    orders: rawOrders.map(function (o) {
      return {
        id: String(o.id),
        code: String(o.code || ''),
        customerId: String(o.customerId || ''),
        customerName: String(o.customerName || ''),
        phone: String(o.phone || ''),
        date: String(o.date || ''),
        address: String(o.address || ''),
        paymentMethod: String(o.paymentMethod || 'Yape'),
        status: String(o.status || 'Pendiente'),
        total: toNum_(o.total, 0),
        notes: String(o.notes || ''),
        inquiryId: o.inquiryId ? String(o.inquiryId) : null,
        createdAt: String(o.createdAt || ''),
        updatedAt: String(o.updatedAt || ''),
      };
    }),
    orderItems: rawOrderItems.map(function (oi) {
      return {
        id: String(oi.id),
        orderId: String(oi.orderId || ''),
        productId: String(oi.productId || ''),
        productName: String(oi.productName || ''),
        variantLabel: String(oi.variantLabel || ''),
        quantity: toNum_(oi.quantity, 1),
        unitPrice: toNum_(oi.unitPrice, 0),
        subtotal: toNum_(oi.subtotal, 0),
      };
    }),
    settings: settings,
    enabledModules: enabledModules,
    users: [],
    activity: [],
  };
}

function saveSnapshot_(ss, snapshot) {
  const now = new Date().toISOString();

  const productRows = (snapshot.products || []).map(function (p) {
    return Object.assign({}, p, {
      sizesJson: JSON.stringify(p.sizes || []),
      colorsJson: JSON.stringify(p.colors || []),
    });
  });

  overwriteSheetObjects_(ss, 'Products', productRows);
  overwriteSheetObjects_(ss, 'Categories', snapshot.categories || []);
  overwriteSheetObjects_(ss, 'Variants', snapshot.variants || []);
  overwriteSheetObjects_(ss, 'ProductImages', snapshot.productImages || []);
  overwriteSheetObjects_(ss, 'Tags', snapshot.tags || []);
  overwriteSheetObjects_(
    ss,
    'ProductTags',
    (snapshot.productTags || []).map(function (pt) {
      return { productId: pt.productId, tagId: pt.tagId, createdAt: now };
    })
  );
  overwriteSheetObjects_(ss, 'Customers', snapshot.customers || []);
  overwriteSheetObjects_(ss, 'Inquiries', snapshot.inquiries || []);
  overwriteSheetObjects_(ss, 'Orders', snapshot.orders || []);
  overwriteSheetObjects_(ss, 'OrderItems', snapshot.orderItems || []);

  const settingsRows = [];
  if (snapshot.settings) {
    Object.keys(snapshot.settings).forEach(function (k) {
      settingsRows.push({
        key: k,
        value: String(snapshot.settings[k] === undefined || snapshot.settings[k] === null ? '' : snapshot.settings[k]),
        category: 'store',
        updatedAt: now,
      });
    });
  }
  if (snapshot.enabledModules) {
    settingsRows.push({
      key: 'enabledModules',
      value: JSON.stringify(snapshot.enabledModules),
      category: 'modules',
      updatedAt: now,
    });
  }
  overwriteSheetObjects_(ss, 'Settings', settingsRows);
}

/* ========================= ENDPOINT PRINCIPAL ========================= */

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    verifySecret_(body);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = String(body.action || '');

    if (action === 'ping') {
      const checks = ensureAllSheets_(ss);
      return jsonResponse_({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        checks: checks,
      });
    }

    if (action === 'get_snapshot') {
      ensureAllSheets_(ss);
      return jsonResponse_({ ok: true, snapshot: buildSnapshot_(ss) });
    }

    lock.waitLock(20000);
    try {
      ensureAllSheets_(ss);

      if (action === 'save_snapshot') {
        if (!body.snapshot) return jsonResponse_({ ok: false, error: 'Falta snapshot.' });
        saveSnapshot_(ss, body.snapshot);
        return jsonResponse_({ ok: true, syncedAt: new Date().toISOString() });
      }

      if (action === 'upsert_row') {
        const res = upsertRow_(ss, String(body.sheet), body.record || {});
        return jsonResponse_({ ok: true, result: res });
      }

      if (action === 'delete_row') {
        const deleted = deleteRowByField_(
          ss,
          String(body.sheet),
          String(body.field || 'id'),
          body.value
        );
        return jsonResponse_({ ok: true, deleted: deleted });
      }

      if (action === 'replace_product_bundle') {
        const p = body.product;
        if (!p || !p.id) return jsonResponse_({ ok: false, error: 'Producto inválido.' });
        upsertRow_(
          ss,
          'Products',
          Object.assign({}, p, {
            sizesJson: JSON.stringify(p.sizes || []),
            colorsJson: JSON.stringify(p.colors || []),
          })
        );
        deleteRowByField_(ss, 'ProductImages', 'productId', p.id);
        deleteRowByField_(ss, 'Variants', 'productId', p.id);
        deleteRowByField_(ss, 'ProductTags', 'productId', p.id);

        (body.images || []).forEach(function (img) {
          upsertRow_(ss, 'ProductImages', img);
        });
        (body.variants || []).forEach(function (v) {
          upsertRow_(ss, 'Variants', v);
        });
        const now = new Date().toISOString();
        (p.tagIds || []).forEach(function (tagId) {
          upsertRow_(ss, 'ProductTags', { productId: p.id, tagId: tagId, createdAt: now });
        });
        return jsonResponse_({ ok: true });
      }

      if (action === 'create_order_bundle') {
        if (!body.order || !body.order.id) return jsonResponse_({ ok: false, error: 'Pedido inválido.' });
        upsertRow_(ss, 'Orders', body.order);
        (body.items || []).forEach(function (oi) {
          upsertRow_(ss, 'OrderItems', oi);
        });
        if (body.inquiryId) {
          const inquiries = readSheetObjects_(ss, 'Inquiries');
          const match = inquiries.find(function (i) {
            return String(i.id) === String(body.inquiryId);
          });
          if (match) {
            match.status = 'order_confirmed';
            match.updatedAt = new Date().toISOString();
            upsertRow_(ss, 'Inquiries', match);
          }
        }
        return jsonResponse_({ ok: true });
      }

      if (action === 'delete_category_safe') {
        const deletingId = String(body.categoryId || '');
        const reassignToId = body.reassignToId ? String(body.reassignToId) : '';
        if (!deletingId) return jsonResponse_({ ok: false, error: 'Falta categoryId.' });

        const products = readSheetObjects_(ss, 'Products');
        products.forEach(function (p) {
          if (String(p.categoryId) === deletingId && reassignToId) {
            p.categoryId = reassignToId;
            p.subcategoryId = '';
            upsertRow_(ss, 'Products', p);
          } else if (String(p.subcategoryId) === deletingId) {
            p.subcategoryId = '';
            upsertRow_(ss, 'Products', p);
          }
        });
        const deleted = deleteRowByField_(ss, 'Categories', 'id', deletingId);
        return jsonResponse_({ ok: true, deleted: deleted });
      }

      if (action === 'create_public_inquiry') {
        const inq = body.inquiry;
        if (!inq || !inq.productName || !inq.message) {
          return jsonResponse_({ ok: false, error: 'Producto y mensaje son obligatorios.' });
        }
        const now = new Date().toISOString();
        const record = {
          id: String(inq.id || 'inq_' + Utilities.getUuid().slice(0, 8)),
          productId: String(inq.productId || '').slice(0, 80),
          productName: String(inq.productName).slice(0, 160),
          customerId: '',
          customerName: String(inq.customerName || 'Visitante web').slice(0, 120),
          phone: String(inq.phone || '').slice(0, 40),
          color: String(inq.color || 'Único').slice(0, 60),
          size: String(inq.size || 'Única').slice(0, 30),
          quantity: Math.max(1, Math.min(999, Math.floor(toNum_(inq.quantity, 1)))),
          source: 'WhatsApp',
          status: 'received',
          message: String(inq.message).slice(0, 1000),
          createdAt: String(inq.createdAt || now),
          updatedAt: String(inq.updatedAt || now),
        };
        const res = upsertRow_(ss, 'Inquiries', record);
        return jsonResponse_({ ok: true, id: record.id, result: res });
      }

      return jsonResponse_({ ok: false, error: 'Acción no soportada: ' + action });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: String(err && err.message ? err.message : err),
    });
  }
}

function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'DOGEK CMS Google Apps Script Backend',
    sheets: SHEET_SCHEMAS.map(function (s) { return s.name; }),
  });
}
