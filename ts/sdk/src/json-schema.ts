/** A primitive JSON value. */
export type JSONPrimitive = string | number | boolean | null;

/** Any value that can be represented in JSON. */
export type JSONValue = JSONPrimitive | JSONObject | JSONArray;

/** A JSON object with string keys and JSON-compatible values. */
export type JSONObject = { [key: string]: JSONValue };

/** A JSON array containing JSON-compatible values. */
export type JSONArray = JSONValue[];

/** A JSON value in a schema, including readonly literals. */
export type JSONSchemaValue =
  | JSONPrimitive
  | { readonly [key: string]: JSONSchemaValue }
  | readonly JSONSchemaValue[];

/** Valid values for the JSON Schema `type` keyword. */
export type JSONSchemaType =
  | "null"
  | "boolean"
  | "object"
  | "array"
  | "number"
  | "integer"
  | "string";

/**
 * A JSON Schema document or subschema.
 *
 * Boolean schemas are supported: `true` accepts anything, `false` rejects everything.
 */
export type JSONSchema = boolean | JSONSchemaObject;

/**
 * A JSON Schema object covering the Draft 2020-12 vocabularies.
 *
 * This is intended for SDK typing and editor help, not as a complete validator.
 */
export type JSONSchemaObject = {
  $id?: string;
  $schema?: string;
  $ref?: string;
  $anchor?: string;
  $dynamicRef?: string;
  $dynamicAnchor?: string;
  $vocabulary?: Record<string, boolean>;
  $comment?: string;
  $defs?: Record<string, JSONSchema>;

  // Compatibility keywords from earlier drafts.
  $recursiveRef?: string;
  $recursiveAnchor?: boolean;
  definitions?: Record<string, JSONSchema>;
  dependencies?: Record<string, JSONSchema | readonly string[]>;

  title?: string;
  description?: string;
  default?: JSONSchemaValue;
  examples?: readonly JSONSchemaValue[];
  deprecated?: boolean;
  readOnly?: boolean;
  writeOnly?: boolean;

  type?: JSONSchemaType | readonly JSONSchemaType[];
  enum?: readonly JSONSchemaValue[];
  const?: JSONSchemaValue;

  properties?: Record<string, JSONSchema>;
  patternProperties?: Record<string, JSONSchema>;
  additionalProperties?: JSONSchema;
  required?: readonly string[];
  propertyNames?: JSONSchema;
  minProperties?: number;
  maxProperties?: number;
  dependentRequired?: Record<string, readonly string[]>;
  dependentSchemas?: Record<string, JSONSchema>;
  unevaluatedProperties?: JSONSchema;

  items?: JSONSchema | readonly JSONSchema[];
  prefixItems?: readonly JSONSchema[];
  additionalItems?: JSONSchema;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;
  contains?: JSONSchema;
  minContains?: number;
  maxContains?: number;
  unevaluatedItems?: JSONSchema;

  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: string;
  contentEncoding?: string;
  contentMediaType?: string;
  contentSchema?: JSONSchema;

  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  multipleOf?: number;

  allOf?: readonly JSONSchema[];
  anyOf?: readonly JSONSchema[];
  oneOf?: readonly JSONSchema[];
  not?: JSONSchema;
  if?: JSONSchema;
  then?: JSONSchema;
  else?: JSONSchema;
};
