
export class Utils {
  static simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  static extractInvoiceId(packets) {
    for (let i = packets.length - 1; i >= 0; i--) {
      const url = String(packets[i].url || '').toLowerCase();
      const match = url.match(/\/invoices\/(\d+)/);
      if (match) return match[1];
    }
    return null;
  }

  static flattenObject(obj, prefix = '') {
    return Object.entries(obj || {}).reduce((acc, [key, value]) => {
      const newKey = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        Object.assign(acc, this.flattenObject(value, newKey));
      } else {
        acc[newKey] = value;
      }
      return acc;
    }, {});
  }

  static getFirstObject(value) {
    if (!value) return null;
    if (Array.isArray(value)) {
      return value.find(x => x && typeof x === 'object') || null;
    }
    return (typeof value === 'object') ? value : null;
  }

  static parseName(fullName) {
    if (!fullName) return { firstName: '', lastName: '' };
    
    const nameParts = fullName.trim().split(/\s+/);
    if (nameParts.length >= 2) {
      return {
        lastName: nameParts[0],
        firstName: nameParts.slice(1).join(' ')
      };
    } else if (nameParts.length === 1) {
      return {
        firstName: nameParts[0],
        lastName: ''
      };
    }
    
    return { firstName: '', lastName: '' };
  }

  static wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  static addOnceStyle(css, id) {
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = css;
    document.head.appendChild(style);
  }

  static log(level, message, ...args) {
    const levels = ['ERROR', 'WARN', 'INFO', 'DEBUG'];
    const prefix = `[PV ${levels[level]}]`;
    console.log(prefix, message, ...args);
  }
}
