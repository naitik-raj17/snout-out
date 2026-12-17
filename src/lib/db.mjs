import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { HttpError } from './http.mjs';

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
export const getItem = async (TableName, Key) => (await ddb.send(new GetCommand({ TableName, Key }))).Item;

// Conditional write. If the condition fails, the caller gets a 409 that says why.
export async function change(TableName, Key, params, conflict) {
  try { return (await ddb.send(new UpdateCommand({ TableName, Key, ReturnValues: 'ALL_NEW', ...params }))).Attributes; }
  catch (e) { throw e.name === 'ConditionalCheckFailedException' ? new HttpError(409, conflict) : e; }
}

export async function scanAll(TableName) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const r = await ddb.send(new ScanCommand({ TableName, ExclusiveStartKey }));
    items.push(...(r.Items ?? []));
    ExclusiveStartKey = r.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}
