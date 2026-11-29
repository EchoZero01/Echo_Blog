/**
 * 极简 ZIP 解压（只依赖 node:zlib），够用来读旧站的「备份全部」压缩包。
 * 支持 store(0) 和 deflate(8) 两种压缩方式，也就是 Windows「发送到 → 压缩文件夹」
 * 和浏览器下载的 zip 都会用到的那两种。
 */
import zlib from "node:zlib";

const EOCD_SIG = 0x06054b50;
const CEN_SIG = 0x02014b50;
const LOC_SIG = 0x04034b50;

function findEOCD(buf) {
	// EOCD 定长 22 字节，后面可能跟最多 65535 字节的注释
	const minPos = Math.max(0, buf.length - 22 - 0xffff);
	for (let i = buf.length - 22; i >= minPos; i--) {
		if (buf.readUInt32LE(i) === EOCD_SIG) return i;
	}
	return -1;
}

/**
 * @param {Buffer} buf zip 文件内容
 * @returns {Array<{name: string, data: Buffer}>}
 */
export function unzip(buf) {
	const eocd = findEOCD(buf);
	if (eocd < 0) throw new Error("不是有效的 zip 文件（找不到中央目录）");

	const count = buf.readUInt16LE(eocd + 10);
	const cenOffset = buf.readUInt32LE(eocd + 16);

	const entries = [];
	let ptr = cenOffset;

	for (let i = 0; i < count; i++) {
		if (buf.readUInt32LE(ptr) !== CEN_SIG) break;

		const method = buf.readUInt16LE(ptr + 10);
		const compSize = buf.readUInt32LE(ptr + 20);
		const uncompSize = buf.readUInt32LE(ptr + 24);
		const nameLen = buf.readUInt16LE(ptr + 28);
		const extraLen = buf.readUInt16LE(ptr + 30);
		const commentLen = buf.readUInt16LE(ptr + 32);
		const localOffset = buf.readUInt32LE(ptr + 42);
		const name = buf.toString("utf8", ptr + 46, ptr + 46 + nameLen);

		ptr += 46 + nameLen + extraLen + commentLen;

		// 目录条目跳过
		if (name.endsWith("/")) continue;

		if (buf.readUInt32LE(localOffset) !== LOC_SIG) continue;

		const locNameLen = buf.readUInt16LE(localOffset + 26);
		const locExtraLen = buf.readUInt16LE(localOffset + 28);
		const dataStart = localOffset + 30 + locNameLen + locExtraLen;
		const raw = buf.subarray(dataStart, dataStart + compSize);

		let data;
		if (method === 0) {
			data = Buffer.from(raw);
		} else if (method === 8) {
			data = zlib.inflateRawSync(raw);
		} else {
			continue; // 其它压缩方式不支持，直接跳过
		}

		if (uncompSize && data.length !== uncompSize) {
			// 大小对不上不致命，继续用解出来的数据
		}

		entries.push({ name, data });
	}

	return entries;
}

export default unzip;
