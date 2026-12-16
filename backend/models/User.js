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
      uppercase: true,
      trim: true,
    },
    department: {
      type: String,
      enum: [...DEPARTMENTS, 'Administration'],
      default: 'Support Team',
      trim: true,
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

userSchema.index({ role: 1, isActive: 1 });

userSchema.pre('validate', function normalizeUserFields(next) {
  if (typeof this.role === 'string') {
    const upper = this.role.trim().toUpperCase();
    this.role = upper === 'ADMIN' || upper === 'HOD' ? 'ADMIN' : 'EXECUTIVE';
  }
  if (typeof this.isActive !== 'boolean') {
    this.isActive = this.isActive !== false;
  }
  if (!this.department || !String(this.department).trim()) {
    this.department = this.role === 'ADMIN' ? 'Administration' : 'Support Team';
  } else {
    const dept = String(this.department).trim();
    if (![...DEPARTMENTS, 'Administration'].includes(dept)) {
      this.department = this.role === 'ADMIN' ? 'Administration' : 'Support Team';
    } else {
      this.department = dept;
    }
  }
  next();
});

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

userSchema.statics.normalizeUsersConsistency = async function normalizeUsersConsistency() {
  try {
    const docs = await this.collection
      .find({}, { projection: { role: 1, department: 1, isActive: 1 } })
      .toArray();
    let updatedCount = 0;

    for (const doc of docs) {
      const updates = {};
      const rawRole = String(doc.role || 'EXECUTIVE').trim().toUpperCase();
      const normalizedRole =
        rawRole === 'ADMIN' || rawRole === 'HOD' ? 'ADMIN' : 'EXECUTIVE';
      if (doc.role !== normalizedRole) {
        updates.role = normalizedRole;
      }

      const normalizedActive =
        typeof doc.isActive === 'boolean' ? doc.isActive : doc.isActive !== false;
      if (doc.isActive !== normalizedActive) {
        updates.isActive = normalizedActive;
      }

      const rawDept = String(doc.department || '').trim();
      const validDepartments = [...DEPARTMENTS, 'Administration'];
      const normalizedDept = validDepartments.includes(rawDept)
        ? rawDept
        : normalizedRole === 'ADMIN'
        ? 'Administration'
        : 'Support Team';
      if (doc.department !== normalizedDept) {
        updates.department = normalizedDept;
      }

      if (Object.keys(updates).length > 0) {
        await this.collection.updateOne({ _id: doc._id }, { $set: updates });
        updatedCount += 1;
      }
    }

    return updatedCount;
  } catch (err) {
    if (err.code === 26 || err.codeName === 'NamespaceNotFound') {
      return 0;
    }
    throw err;
  }
};

const User = mongoose.model('User', userSchema);
export default User;
