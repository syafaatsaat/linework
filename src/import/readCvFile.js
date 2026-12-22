import { fromBackup } from '../cv/backup.js'
import { parseCv } from './parseCv.js'
import { readDocx } from './readDocx.js'

// Errors whose message is written for the user.
export class ImportError extends Error {}

const MAX_BYTES = 10 * 1024 * 1024

function kindOf(file) {
  const name = file.name.toLowerCase()
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf'
  if (name.endsWith('.docx')) return 'docx'
  if (name.endsWith('.json') || file.type === 'application/json') return 'backup'
  if (name.endsWith('.doc')) {
    throw new ImportError('Old Word (.doc) files can’t be read. Save it as .docx or PDF and try again.')
  }
  throw new ImportError('Choose a PDF, a Word (.docx) file or a Linework backup (.json).')
}

// Returns { data: { order, committed }, review: [sectionKey], notes: [string], exact }.
export async function readCvFile(file) {
  const kind = kindOf(file)
  if (file.size > MAX_BYTES) throw new ImportError('That file is over 10 MB. A CV should be much smaller.')
  if (kind === 'backup') return readBackup(file)
  const buffer = await file.arrayBuffer()

  let lines
  let producer = ''
  if (kind === 'docx') {
    let docx
    try {
      docx = await readDocx(buffer)
    } catch {
      throw new ImportError('That doesn’t look like a valid Word file.')
    }
    // Exported by Linework: restore it exactly, nothing to check.
    if (docx.embedded) return { data: docx.embedded, review: [], notes: [], exact: true }
    lines = docx.lines
  } else {
    const { readPdf } = await import('./readPdf.js')
    try {
      ;({ lines, producer } = await readPdf(buffer))
    } catch (error) {
      console.error(error)
      if (error?.name === 'PasswordException') throw new ImportError('That PDF is password-protected. Remove the password and try again.')
      throw new ImportError('That doesn’t look like a valid PDF.')
    }
  }

  if (!lines.some((line) => /[a-z]{2}/i.test(line.text))) throw new ImportError(noTextMessage(kind, producer))
  return { ...parseCv(lines), exact: false }
}

// Windows' "Microsoft Print to PDF" printer draws text as shapes, so its PDFs
// have no text layer (Producer "Microsoft: Print To PDF"). Chrome's own
// "Save as PDF" destination keeps the text.
function noTextMessage(kind, producer) {
  if (kind !== 'pdf') return 'No text found in that file.'
  if (/microsoft:? print to pdf/i.test(producer)) {
    return 'That PDF was made with Microsoft Print to PDF, which saves text as shapes that can’t be read. Export the PDF again and choose “Save as PDF” as the destination in the print dialog.'
  }
  return 'No text found in that PDF. It may be a scanned image, which Linework can’t read. Try the Word version instead.'
}

// A Linework backup restores exactly, including sections still flagged for checking.
async function readBackup(file) {
  try {
    const { review = [], ...data } = fromBackup(await file.text())
    return { data, review, notes: [], exact: true, source: 'backup' }
  } catch (error) {
    throw new ImportError(
      error.message === 'newer-version'
        ? 'That backup was made by a newer version of Linework. Reload the page and try again.'
        : 'That file isn’t a Linework backup.',
    )
  }
}
