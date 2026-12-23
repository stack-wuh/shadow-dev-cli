import { err } from '../errors.mjs'

// GitLab 占位：当前只做路由识别与响亮失败，不联网、不写盘、不 import GitHub 实现。
const MESSAGE = 'GITLAB_PROVIDER_NOT_IMPLEMENTED: the origin remote is a GitLab repository, but the GitLab provider is not implemented yet'

function notImplemented() {
  throw err('GITLAB_PROVIDER_NOT_IMPLEMENTED', MESSAGE, 1)
}

export function token() {
  notImplemented()
}

export function api() {
  notImplemented()
}

export function repository() {
  notImplemented()
}

export async function findPr() {
  notImplemented()
}

export async function pr() {
  notImplemented()
}

export async function ensurePr() {
  notImplemented()
}
