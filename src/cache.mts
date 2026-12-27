import assert from 'assert';
import type { THashMap } from './util.mjs';

const DELIMITER = ',';

const getKey = (id: string, param: unknown[]) => {
    let params = Array.isArray(param) ?
        param.map(v => JSON.stringify(v)).join(DELIMITER) :
        JSON.stringify(param);
    if (params.length > 0) {
        params += DELIMITER;
    }
    return id + '(' + params;
};

export default class {
    cache = {} as THashMap<{ value?: unknown; error?: unknown; }>;

    clear(id?: string, ...args: unknown[]) {
        if (id === undefined) {
            this.cache = {};
            return;
        }
        const key = getKey(id, args);
        const deletedEntities = [] as unknown[];
        Object.keys(this.cache).forEach(prop => {
            if (prop.startsWith(key)) {
                deletedEntities.push(this.cache[prop].value);
                delete this.cache[prop];
            }
        });
        return deletedEntities;
    }

    cachify<T extends (this: any, ...args: any[]) => any>(f: T, id?: string) {
        assert.strictEqual(typeof f, 'function');
        id = id || f.name;
        assert(id);
        const { cache } = this;
        return function (this: ThisParameterType<T>, ...args: Parameters<T>): ReturnType<T> {
            const key = getKey(id, args);
            const cached = cache[key];
            if (cached) {
                const { value, error } = cached;
                if (error) {
                    throw error;
                }
                return value as ReturnType<T>;
            }
            try {
                let result = f.apply(this, args);
                if (result instanceof Promise) {
                    result = result.then(
                        value => {
                            cache[key] = { value };
                            return value;
                        },
                        error => {
                            cache[key] = { error };
                            throw error;
                        }
                    );
                } else {
                    cache[key] = { value: result };
                }
                return result;
            } catch (error) {
                cache[key] = { error };
                throw error;
            }
        };
    }


    put(id: string, params: unknown[], value: unknown) {
        this.cache[getKey(id, params)] = { value };
    }

};

