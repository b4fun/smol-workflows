export function schema(value) {
  return value;
}

export function string(options) {
  return { ...options, type: "string" };
}

export function number(options) {
  return { ...options, type: "number" };
}

export function integer(options) {
  return { ...options, type: "integer" };
}

export function boolean(options) {
  return { ...options, type: "boolean" };
}

function nullSchema(options) {
  return { ...options, type: "null" };
}

export { nullSchema as null };

export function array(items, options) {
  return { ...options, type: "array", items };
}

export function object(properties, options) {
  return {
    required: Object.keys(properties),
    additionalProperties: false,
    ...options,
    type: "object",
    properties,
  };
}

export function literal(value, options) {
  return { ...options, const: value };
}

export function enumeration(values, options) {
  return { ...options, enum: values };
}

export function union(schemas, options) {
  return { ...options, anyOf: schemas };
}

export function allOf(schemas, options) {
  return { ...options, allOf: schemas };
}

export function oneOf(schemas, options) {
  return { ...options, oneOf: schemas };
}

export function not(schema, options) {
  return { ...options, not: schema };
}

export function nullable(schema, options) {
  return union([schema, nullSchema()], options);
}

export function ref(reference, options) {
  return { ...options, $ref: reference };
}
