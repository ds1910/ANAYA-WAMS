require('dotenv').config()
const mongoose = require('mongoose')

const Product = require('../src/models/product.model')
const RawMaterial = require('../src/models/rawMaterial.model')
const Supplier = require('../src/models/supplier.model')

const SEED_DATA = {
  products: [
    {
      name: 'Toyota Fortuner Legender',
      sku: 'TYT-FRT-LGD-26',
      description: 'Premium SUV allocation lot for high-demand urban dealerships.',
      brand: 'Toyota',
      variant: 'Legender 4x2 AT',
      segment: 'SUV',
      fuelType: 'Diesel',
      transmission: 'Automatic',
      engine: '2.8L Turbo Diesel',
      power: '201 bhp',
      mileage: '14.2 kmpl',
      seating: 7,
      warehouse: 'Pune Central Hub',
      launchTag: 'LIVE',
      leadTimeDays: 12,
      demandIndex: 88,
      imageUrl:
        'https://images.pexels.com/photos/170811/pexels-photo-170811.jpeg?auto=compress&cs=tinysrgb&w=1280',
      unitPrice: 58000,
      stockQty: 12,
      unit: 'pcs',
      isActive: true,
    },
    {
      name: 'Hyundai Creta SX(O) Turbo',
      sku: 'HYU-CRT-SXO-26',
      description: 'Urban SUV allocation batch tuned for metro dealership rotation.',
      brand: 'Hyundai',
      variant: 'SX(O) Turbo DCT',
      segment: 'SUV',
      fuelType: 'Petrol',
      transmission: 'Automatic',
      engine: '1.5L Turbo GDi',
      power: '160 bhp',
      mileage: '17.4 kmpl',
      seating: 5,
      warehouse: 'Navi Mumbai Logistics',
      launchTag: 'LIVE',
      leadTimeDays: 10,
      demandIndex: 81,
      imageUrl:
        'https://images.pexels.com/photos/116675/pexels-photo-116675.jpeg?auto=compress&cs=tinysrgb&w=1280',
      unitPrice: 32500,
      stockQty: 14,
      unit: 'pcs',
      isActive: true,
    },
    {
      name: 'Mahindra Scorpio-N Z8L',
      sku: 'MHD-SCN-Z8L-26',
      description: 'High-demand fleet SUV suitable for mixed city-highway orders.',
      brand: 'Mahindra',
      variant: 'Z8L AT 4WD',
      segment: 'SUV',
      fuelType: 'Diesel',
      transmission: 'Automatic',
      engine: '2.2L mHawk',
      power: '172 bhp',
      mileage: '15.3 kmpl',
      seating: 7,
      warehouse: 'Nashik Vehicle Park',
      launchTag: 'LIVE',
      leadTimeDays: 16,
      demandIndex: 92,
      imageUrl:
        'https://images.pexels.com/photos/120049/pexels-photo-120049.jpeg?auto=compress&cs=tinysrgb&w=1280',
      unitPrice: 38500,
      stockQty: 9,
      unit: 'pcs',
      isActive: true,
    },
    {
      name: 'Tata Nexon EV Empowered+',
      sku: 'TTA-NXN-EV-26',
      description: 'Electric segment allocation with strong demand from Tier-1 dealers.',
      brand: 'Tata',
      variant: 'Empowered+ LR',
      segment: 'EV',
      fuelType: 'Electric',
      transmission: 'Single Speed',
      engine: 'Permanent Magnet Motor',
      power: '143 bhp',
      mileage: '465 km range',
      seating: 5,
      warehouse: 'Bengaluru EV Dock',
      launchTag: 'LIVE',
      leadTimeDays: 18,
      demandIndex: 85,
      imageUrl:
        'https://images.pexels.com/photos/3846205/pexels-photo-3846205.jpeg?auto=compress&cs=tinysrgb&w=1280',
      unitPrice: 29500,
      stockQty: 17,
      unit: 'pcs',
      isActive: true,
    },
    {
      name: 'Kia Seltos GTX+',
      sku: 'KIA-SLT-GTX-26',
      description: 'Turbo SUV premium lot for top performing regional distributors.',
      brand: 'Kia',
      variant: 'GTX+ DCT',
      segment: 'SUV',
      fuelType: 'Petrol',
      transmission: 'Automatic',
      engine: '1.5L Turbo GDi',
      power: '158 bhp',
      mileage: '17.9 kmpl',
      seating: 5,
      warehouse: 'Chennai Port Storage',
      launchTag: 'LIVE',
      leadTimeDays: 11,
      demandIndex: 79,
      imageUrl:
        'https://images.pexels.com/photos/1592384/pexels-photo-1592384.jpeg?auto=compress&cs=tinysrgb&w=1280',
      unitPrice: 56000,
      stockQty: 13,
      unit: 'pcs',
      isActive: true,
    },
    {
      name: 'Maruti Suzuki Grand Vitara Alpha+',
      sku: 'MSZ-GVT-ALP-26',
      description: 'Hybrid SUV city-demand lot for consistent monthly replenishment.',
      brand: 'Maruti Suzuki',
      variant: 'Alpha+ Hybrid',
      segment: 'SUV',
      fuelType: 'Hybrid',
      transmission: 'Automatic',
      engine: '1.5L Smart Hybrid',
      power: '114 bhp',
      mileage: '27.9 kmpl',
      seating: 5,
      warehouse: 'Ahmedabad Auto Yard',
      launchTag: 'LIVE',
      leadTimeDays: 9,
      demandIndex: 76,
      imageUrl:
        'https://images.pexels.com/photos/210019/pexels-photo-210019.jpeg?auto=compress&cs=tinysrgb&w=1280',
      unitPrice: 31000,
      stockQty: 15,
      unit: 'pcs',
      isActive: true,
    },
  ],
  rawMaterials: [
    {
      name: 'Automotive Grade Steel Sheet',
      materialCode: 'STL-A36-01',
      unitCost: 560,
      availableQty: 8200,
      unit: 'kg',
      supplier: {
        name: 'North Metals Supply',
      },
      isActive: true,
    },
    {
      name: 'All Terrain Tyre Compound',
      materialCode: 'TYR-ATC-11',
      unitCost: 220,
      availableQty: 3600,
      unit: 'kg',
      supplier: {
        name: 'RoadGrip Components',
      },
      isActive: true,
    },
    {
      name: 'Battery Cell Pack Module',
      materialCode: 'BAT-LFP-24',
      unitCost: 1420,
      availableQty: 180,
      unit: 'units',
      supplier: {
        name: 'VoltCore Systems',
      },
      isActive: true,
    },
    {
      name: 'Pearl White Paint Compound',
      materialCode: 'PNT-PRL-03',
      unitCost: 95,
      availableQty: 1450,
      unit: 'L',
      supplier: {
        name: 'Apex Coatings',
      },
      isActive: true,
    },
  ],
}

const SUPPLIER_CODE_MAP = {
  'North Metals Supply': 'NMS-SUP-26',
  'RoadGrip Components': 'RGC-SUP-26',
  'VoltCore Systems': 'VCS-SUP-26',
  'Apex Coatings': 'APC-SUP-26',
}

function fallbackSupplierCode(name, index) {
  const compact = String(name || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8)

  return `SUP-${compact || 'AUTO'}-${String(index + 1).padStart(2, '0')}`
}

async function ensureSupplier(supplierName, index) {
  const name = String(supplierName || '').trim()
  if (!name) {
    return null
  }

  const supplierCode = SUPPLIER_CODE_MAP[name] || fallbackSupplierCode(name, index)

  const existing = await Supplier.findOne({
    $or: [{ supplierCode }, { name }],
  })

  if (existing) {
    return existing
  }

  return Supplier.create({
    name,
    supplierCode,
    isActive: true,
  })
}

async function upsertProducts() {
  let created = 0
  let updated = 0

  for (const product of SEED_DATA.products) {
    const normalizedSku = String(product.sku || '').trim().toUpperCase()
    const exists = await Product.exists({ sku: normalizedSku })

    const payload = {
      ...product,
      sku: normalizedSku,
      launchTag: String(product.launchTag || '').trim().toUpperCase(),
    }

    await Product.findOneAndUpdate(
      { sku: normalizedSku },
      { $set: payload },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    )

    if (exists) {
      updated += 1
    } else {
      created += 1
    }
  }

  return { created, updated }
}

async function upsertRawMaterials() {
  let created = 0
  let updated = 0

  for (let index = 0; index < SEED_DATA.rawMaterials.length; index += 1) {
    const material = SEED_DATA.rawMaterials[index]
    const normalizedCode = String(material.materialCode || '').trim().toUpperCase()

    const supplier = await ensureSupplier(material.supplier?.name, index)
    const exists = await RawMaterial.exists({ materialCode: normalizedCode })

    const payload = {
      ...material,
      materialCode: normalizedCode,
      supplier: supplier ? supplier._id : undefined,
    }

    delete payload.supplier?.name

    await RawMaterial.findOneAndUpdate(
      { materialCode: normalizedCode },
      { $set: payload },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    )

    if (exists) {
      updated += 1
    } else {
      created += 1
    }
  }

  return { created, updated }
}

async function run() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing in environment variables')
  }

  await mongoose.connect(process.env.MONGODB_URI)
  console.log('MongoDB connected for inventory seed')

  const productStats = await upsertProducts()
  const rawMaterialStats = await upsertRawMaterials()

  const [productCount, rawMaterialCount] = await Promise.all([
    Product.countDocuments(),
    RawMaterial.countDocuments(),
  ])

  console.log('Product upsert complete:', productStats)
  console.log('Raw material upsert complete:', rawMaterialStats)
  console.log('Current totals:', { productCount, rawMaterialCount })
}

run()
  .catch((error) => {
    console.error('Seed failed:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await mongoose.connection.close()
  })
