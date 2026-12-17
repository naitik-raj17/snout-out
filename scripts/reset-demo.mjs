// Removes everything the demo added: items marked demo: true, and the demo photos
import { DeleteObjectsCommand, paginateListObjectsV2 } from '@aws-sdk/client-s3'
import { Bucket, removeDemo, s3 } from './stack.mjs'

console.log('Removed:', await removeDemo())
let photos = 0
for await (const { Contents = [] } of paginateListObjectsV2({ client: s3 }, { Bucket, Prefix: 'spots/demo/' })) {
  if (Contents.length) await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: Contents.map(({ Key }) => ({ Key })) } }))
  photos += Contents.length
}
console.log(`Removed ${photos} demo photos.`)
