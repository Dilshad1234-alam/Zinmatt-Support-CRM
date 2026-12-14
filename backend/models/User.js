import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const DEPARTMENTS = [
  'Support Team',
  'Tools Team',
  'Social Media',
  'Sales Team',
  'Telecalling',
];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Work email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['EXECUTIVE', 'ADMIN'],
      default: 'EXECUTIVE',
    },
    department: {
      type: String,
      enum: [...DEPARTMENTS, 'Administration'],
      default: 'Support Team',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function matchPassword(enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.statics.dropLegacyUniqueIndexes = async function dropLegacyUniqueIndexes() {
  try {
    const indexes = await this.collection.indexes();
    const dropped = [];
    for (const idx of indexes) {
      if (idx.name === '_id_') continue;
      const isEmailOnly =
        idx.key && Object.keys(idx.key).length === 1 && idx.key.email === 1;
      if (idx.unique && !isEmailOnly) {
        await this.collection.dropIndex(idx.name);
        dropped.push(idx.name);
      }
    }
    return dropped;
  } catch (err) {
    // Collection may not exist yet on a fresh database (NamespaceNotFound code 26)
    if (err.code === 26 || err.codeName === 'NamespaceNotFound') {
      return [];
    }
    throw err;
  }
};

const User = mongoose.model('User', userSchema);
export default User;
