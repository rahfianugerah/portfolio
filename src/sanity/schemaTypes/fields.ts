import { defineArrayMember, defineField, type FieldDefinition } from "sanity";

/**
 * The field kinds the content types are built from. Each helper is one row of the table in
 * the shared contract, so a document type reads like the form it replaced.
 */

type Options = { description?: string; required?: boolean };
type Choice = { value: string; label: string };

/** What every kind shares: its help text, and the one validation the console's forms had. */
const common = ({ description, required }: Options) => ({
  description,
  validation: required ? <R extends { required(): R }>(rule: R) => rule.required() : undefined,
});

export const text = (name: string, title: string, options: Options = {}) =>
  defineField({ name, title, type: "string", ...common(options) });

export const textarea = (name: string, title: string, options: Options = {}) =>
  defineField({ name, title, type: "text", ...common(options) });

export const number = (name: string, title: string, options: Options = {}) =>
  defineField({ name, title, type: "number", ...common(options) });

export const url = (name: string, title: string, options: Options = {}) =>
  defineField({ name, title, type: "url", ...common(options) });

export const boolean = (name: string, title: string, options: Options = {}) =>
  defineField({ name, title, type: "boolean", ...common(options) });

export const image = (name: string, title: string, options: Options = {}) =>
  defineField({ name, title, type: "image", ...common(options) });

/** A file upload field, optionally limited to the types in `accept`. */
export const file = (name: string, title: string, options: Options & { accept?: string } = {}) =>
  defineField({
    name,
    title,
    type: "file",
    options: options.accept ? { accept: options.accept } : undefined,
    ...common(options),
  });

export const select = (name: string, title: string, choices: Choice[], options: Options = {}) =>
  defineField({
    name,
    title,
    type: "string",
    options: { list: choices.map(({ value, label }) => ({ title: label, value })) },
    ...common(options),
  });

export const stringList = (name: string, title: string, options: Options = {}) =>
  defineField({
    name,
    title,
    type: "array",
    of: [defineArrayMember({ type: "string" })],
    ...common(options),
  });

export const imageList = (name: string, title: string, options: Options = {}) =>
  defineField({
    name,
    title,
    type: "array",
    of: [defineArrayMember({ type: "image" })],
    ...common(options),
  });

/** An array of one named inline object. `type` is each item's `_type`, as the contract fixes it. */
export const objectList = (
  name: string,
  title: string,
  type: string,
  itemTitle: string,
  fields: FieldDefinition[],
  options: Options = {},
) =>
  defineField({
    name,
    title,
    type: "array",
    of: [defineArrayMember({ type: "object", name: type, title: itemTitle, fields })],
    ...common(options),
  });

export const organizationReference = (options: Options) =>
  defineField({
    name: "organization",
    title: "Organization",
    type: "reference",
    to: [{ type: "organization" }],
    ...common(options),
  });

/** The old `sort_order`. Lists read lowest first, then oldest first. */
export const sortOrder = defineField({
  name: "sortOrder",
  title: "Order",
  type: "number",
  description: "Lower numbers come first. Entries with the same number are ordered by when they were created.",
  initialValue: 100,
});
