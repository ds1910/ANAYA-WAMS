const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    supplierCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    passwordHash: {
      type: String,
    },
    role: {
      type: String,
      enum: ["SUPPLIER"],
      default: "SUPPLIER",
    },
    address: {
      line1: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: "India" },
    },
    suppliesRawMaterials: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const isBcryptHash = (value) => typeof value === "string" && value.startsWith("$2");

// Ensure passwordHash is hashed on create/save operations.
supplierSchema.pre("save", async function hashPasswordOnSave(next) {
  if (!this.isModified("passwordHash") || !this.passwordHash) return next();
  if (isBcryptHash(this.passwordHash)) return next();

  this.passwordHash = await bcrypt.hash(this.passwordHash, 10);
  next();
});

// Ensure passwordHash is hashed on update operations.
supplierSchema.pre("findOneAndUpdate", async function hashPasswordOnUpdate(next) {
  const update = this.getUpdate() || {};
  const password = update.passwordHash || (update.$set && update.$set.passwordHash);

  if (!password || isBcryptHash(password)) return next();

  const hashed = await bcrypt.hash(password, 10);
  if (update.$set && update.$set.passwordHash) {
    update.$set.passwordHash = hashed;
  } else {
    update.passwordHash = hashed;
  }

  this.setUpdate(update);
  next();
});

module.exports = mongoose.model("Supplier", supplierSchema);