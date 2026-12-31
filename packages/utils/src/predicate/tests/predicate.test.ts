import { describe, expect, it } from 'vite-plus/test';

import {
  hasMethods,
  isAbortError,
  isBoolean,
  isFunction,
  isNil,
  isNull,
  isNumber,
  isObject,
  isPlainObject,
  isPromise,
  isQuerySelectorAllCapable,
  isString,
  isUndefined,
  isFiniteNumber,
} from '../predicate';

describe('predicate', () => {
  describe('isString', () => {
    it('returns true for strings', () => {
      expect(isString('')).toBe(true);
      expect(isString('hello')).toBe(true);
      expect(isString('123')).toBe(true);
    });

    it('returns false for non-strings', () => {
      expect(isString(123)).toBe(false);
      expect(isString(null)).toBe(false);
      expect(isString(undefined)).toBe(false);
      expect(isString({})).toBe(false);
      expect(isString([])).toBe(false);
      expect(isString(true)).toBe(false);
    });
  });

  describe('isNumber', () => {
    it('returns true for numbers', () => {
      expect(isNumber(0)).toBe(true);
      expect(isNumber(123)).toBe(true);
      expect(isNumber(-1)).toBe(true);
      expect(isNumber(3.14)).toBe(true);
      expect(isNumber(Number.NaN)).toBe(true);
      expect(isNumber(Infinity)).toBe(true);
    });

    it('returns false for non-numbers', () => {
      expect(isNumber('123')).toBe(false);
      expect(isNumber(null)).toBe(false);
      expect(isNumber(undefined)).toBe(false);
      expect(isNumber({})).toBe(false);
      expect(isNumber([])).toBe(false);
      expect(isNumber(true)).toBe(false);
    });
  });

  describe('isBoolean', () => {
    it('returns true for booleans', () => {
      expect(isBoolean(true)).toBe(true);
      expect(isBoolean(false)).toBe(true);
    });

    it('returns false for non-booleans', () => {
      expect(isBoolean(0)).toBe(false);
      expect(isBoolean(1)).toBe(false);
      expect(isBoolean('true')).toBe(false);
      expect(isBoolean(null)).toBe(false);
      expect(isBoolean(undefined)).toBe(false);
      expect(isBoolean({})).toBe(false);
    });
  });

  describe('isFunction', () => {
    it('returns true for functions', () => {
      expect(isFunction(() => {})).toBe(true);
      expect(isFunction(() => {})).toBe(true);
      expect(isFunction(async () => {})).toBe(true);
      expect(isFunction(class {})).toBe(true);
      expect(isFunction(Array.isArray)).toBe(true);
    });

    it('returns false for non-functions', () => {
      expect(isFunction({})).toBe(false);
      expect(isFunction([])).toBe(false);
      expect(isFunction('function')).toBe(false);
      expect(isFunction(null)).toBe(false);
      expect(isFunction(undefined)).toBe(false);
    });
  });

  describe('isNull', () => {
    it('returns true for null', () => {
      expect(isNull(null)).toBe(true);
    });

    it('returns false for non-null', () => {
      expect(isNull(undefined)).toBe(false);
      expect(isNull(0)).toBe(false);
      expect(isNull('')).toBe(false);
      expect(isNull(false)).toBe(false);
      expect(isNull({})).toBe(false);
    });
  });

  describe('isUndefined', () => {
    it('returns true for undefined', () => {
      expect(isUndefined(undefined)).toBe(true);
      expect(isUndefined(void 0)).toBe(true);
    });

    it('returns false for non-undefined', () => {
      expect(isUndefined(null)).toBe(false);
      expect(isUndefined(0)).toBe(false);
      expect(isUndefined('')).toBe(false);
      expect(isUndefined(false)).toBe(false);
      expect(isUndefined({})).toBe(false);
    });
  });

  describe('isNil', () => {
    it('returns true for null and undefined', () => {
      expect(isNil(null)).toBe(true);
      expect(isNil(undefined)).toBe(true);
    });

    it('returns false for non-nil values', () => {
      expect(isNil(0)).toBe(false);
      expect(isNil('')).toBe(false);
      expect(isNil(false)).toBe(false);
      expect(isNil({})).toBe(false);
      expect(isNil([])).toBe(false);
      expect(isNil(Number.NaN)).toBe(false);
    });
  });

  describe('isPromise', () => {
    it('returns true for promises', () => {
      expect(isPromise(Promise.resolve())).toBe(true);
      expect(isPromise(Promise.reject().catch(() => {}))).toBe(true);
      expect(isPromise(new Promise(() => {}))).toBe(true);
    });

    it('returns false for non-promises', () => {
      expect(isPromise({})).toBe(false);
      expect(isPromise({ then: () => {} })).toBe(false); // thenable but not Promise
      expect(isPromise(null)).toBe(false);
      expect(isPromise(undefined)).toBe(false);
      expect(isPromise(() => {})).toBe(false);
    });
  });

  describe('isObject', () => {
    it('returns true for objects', () => {
      expect(isObject({})).toBe(true);
      expect(isObject([])).toBe(true);
      expect(isObject(new Date())).toBe(true);
      expect(isObject(/regex/)).toBe(true);
      expect(isObject(new Map())).toBe(true);
      expect(isObject(new Set())).toBe(true);
    });

    it('returns false for null', () => {
      expect(isObject(null)).toBe(false);
    });

    it('returns false for primitives', () => {
      expect(isObject(undefined)).toBe(false);
      expect(isObject('string')).toBe(false);
      expect(isObject(123)).toBe(false);
      expect(isObject(true)).toBe(false);
      expect(isObject(Symbol())).toBe(false);
    });

    it('returns false for functions', () => {
      expect(isObject(() => {})).toBe(false);
    });
  });

  describe('isPlainObject', () => {
    it('returns true for plain objects', () => {
      expect(isPlainObject({})).toBe(true);
      expect(isPlainObject({ a: 1 })).toBe(true);
      expect(isPlainObject(Object.create(null))).toBe(true);
      expect(isPlainObject(new Object())).toBe(true);
    });

    it('returns false for arrays', () => {
      expect(isPlainObject([])).toBe(false);
      expect(isPlainObject([1, 2, 3])).toBe(false);
    });

    it('returns false for class instances', () => {
      class Foo {}
      expect(isPlainObject(new Foo())).toBe(false);
      expect(isPlainObject(new Date())).toBe(false);
      expect(isPlainObject(new Map())).toBe(false);
      expect(isPlainObject(new Set())).toBe(false);
      expect(isPlainObject(/regex/)).toBe(false);
    });

    it('returns false for primitives', () => {
      expect(isPlainObject(null)).toBe(false);
      expect(isPlainObject(undefined)).toBe(false);
      expect(isPlainObject('string')).toBe(false);
      expect(isPlainObject(123)).toBe(false);
      expect(isPlainObject(true)).toBe(false);
      expect(isPlainObject(Symbol())).toBe(false);
    });

    it('returns false for functions', () => {
      expect(isPlainObject(() => {})).toBe(false);
      expect(isPlainObject(() => {})).toBe(false);
    });
  });

  describe('hasMethods', () => {
    it('returns true when every name is a callable method', () => {
      expect(hasMethods({ play: () => {}, pause: () => {} }, ['play', 'pause'])).toBe(true);
      expect(hasMethods(new Map(), ['get', 'set'])).toBe(true);
    });

    it('finds methods inherited from a prototype', () => {
      class Engine {
        on() {}
        off() {}
      }
      expect(hasMethods(new Engine(), ['on', 'off'])).toBe(true);
    });

    it('returns true for an empty list of methods', () => {
      expect(hasMethods({}, [])).toBe(true);
    });

    it('returns false when a name is missing or not callable', () => {
      expect(hasMethods({ play: () => {} }, ['play', 'pause'])).toBe(false);
      expect(hasMethods({ play: 'nope' }, ['play'])).toBe(false);
    });

    it('returns false for non-objects', () => {
      expect(hasMethods(null, ['play'])).toBe(false);
      expect(hasMethods(undefined, ['play'])).toBe(false);
      expect(hasMethods('play', ['play'])).toBe(false);
      // A function can carry methods, but callers here are matching object shapes.
      expect(hasMethods(() => {}, [])).toBe(false);
    });
  });

  describe('isQuerySelectorAllCapable', () => {
    it('returns true when querySelectorAll is callable', () => {
      class Adapter extends EventTarget {
        querySelectorAll() {
          return [];
        }
      }
      expect(isQuerySelectorAllCapable(new Adapter())).toBe(true);
      expect(isQuerySelectorAllCapable({ querySelectorAll: () => [] })).toBe(true);
    });

    it('returns false when querySelectorAll is missing or not callable', () => {
      expect(isQuerySelectorAllCapable(new EventTarget())).toBe(false);
      expect(isQuerySelectorAllCapable({ querySelectorAll: 'track' })).toBe(false);
    });

    it('returns false for non-objects', () => {
      expect(isQuerySelectorAllCapable(null)).toBe(false);
      expect(isQuerySelectorAllCapable(undefined)).toBe(false);
    });
  });

  describe('isAbortError', () => {
    it('returns true for AbortError', () => {
      const error = new DOMException('Aborted', 'AbortError');

      expect(isAbortError(error)).toBe(true);
    });

    it('returns true for custom AbortError', () => {
      const error = new Error('Aborted');

      error.name = 'AbortError';
      expect(isAbortError(error)).toBe(true);
    });

    it('returns false for other errors', () => {
      expect(isAbortError(new Error('test'))).toBe(false);
      expect(isAbortError(new TypeError('test'))).toBe(false);
      expect(isAbortError(new RangeError('test'))).toBe(false);
    });

    it('returns false for non-errors', () => {
      expect(isAbortError(null)).toBe(false);
      expect(isAbortError(undefined)).toBe(false);
      expect(isAbortError('AbortError')).toBe(false);
      expect(isAbortError({ name: 'AbortError' })).toBe(false);
    });
  });
});

describe('isFiniteNumber', () => {
  it('accepts finite numbers only', () => {
    expect(isFiniteNumber(0)).toBe(true);
    expect(isFiniteNumber(-2.5)).toBe(true);
    expect(isFiniteNumber(Number.NaN)).toBe(false);
    expect(isFiniteNumber(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isFiniteNumber('1')).toBe(false);
    expect(isFiniteNumber(undefined)).toBe(false);
  });
});
