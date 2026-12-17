// Shared by the demo scripts: finds the app's tables and bucket from the deployed stack
import { CloudFormationClient, DescribeStackResourcesCommand, DescribeStacksCommand } from '@aws-sdk/client-cloudformation'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { BatchWriteCommand, DynamoDBDocumentClient, paginateScan } from '@aws-sdk/lib-dynamodb'
import { S3Client } from '@aws-sdk/client-s3'

const region = process.env.AWS_REGION ?? 'ap-south-1', StackName = process.env.STACK ?? 'snout-out'
const cfn = new CloudFormationClient({ region })
const [{ StackResources }, { Stacks }] = await Promise.all([cfn.send(new DescribeStackResourcesCommand({ StackName })), cfn.send(new DescribeStacksCommand({ StackName }))])
const id = name => StackResources.find(r => r.LogicalResourceId === name).PhysicalResourceId

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region }), { marshallOptions: { removeUndefinedValues: true } })
export const s3 = new S3Client({ region })
export const Bucket = id('PhotoBucket')
export const appUrl = Stacks[0].Outputs.find(o => o.OutputKey === 'AppUrl').OutputValue
// table -> its key
export const keys = { Spots: ['spotId'], Volunteers: ['sub'], Rescues: ['rescueId'], Handoffs: ['spotId'], Needs: ['needId'], Events: ['eventId'], Rsvps: ['eventId', 'sub'] }
export const table = Object.fromEntries(Object.keys(keys).map(n => [n, id(`${n}Table`)]))

async function batch(TableName, requests) {
  for (let i = 0; i < requests.length; i += 25) {
    let RequestItems = { [TableName]: requests.slice(i, i + 25) }
    while (Object.keys(RequestItems).length) ({ UnprocessedItems: RequestItems = {} } = await ddb.send(new BatchWriteCommand({ RequestItems })))
  }
}
export const put = (name, items) => batch(table[name], items.map(Item => ({ PutRequest: { Item } })))

// Deletes only items marked demo: true
export async function removeDemo() {
  const removed = {}
  await Promise.all(Object.entries(keys).map(async ([name, key]) => {
    const found = []
    for await (const page of paginateScan({ client: ddb }, { TableName: table[name], FilterExpression: 'demo = :t', ExpressionAttributeValues: { ':t': true } })) found.push(...page.Items)
    await batch(table[name], found.map(x => ({ DeleteRequest: { Key: Object.fromEntries(key.map(k => [k, x[k]])) } })))
    removed[name] = found.length
  }))
  return removed
}
