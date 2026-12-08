import { canDownloadFiles, downloadIcs } from './downloadIcs';

/**
 * The jest-expo preset can't run under jsdom, so these tests stub the tiny slice of the
 * browser API that downloadIcs uses: object URLs and an <a> element in document.body.
 */
type FakeLink = {
  href: string;
  download: string;
  click: jest.Mock;
  remove: jest.Mock;
  attached: boolean;
};

const BLOB_URL = 'blob:gumi/1';

describe('downloadIcs', () => {
  const globals = globalThis as { document?: unknown };
  const originalDocument = globals.document;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  let createObjectURL: jest.Mock;
  let revokeObjectURL: jest.Mock;
  let links: FakeLink[];
  let attachedOnClick: boolean[];

  function createLink(): FakeLink {
    const link: FakeLink = {
      href: '',
      download: '',
      attached: false,
      click: jest.fn(() => attachedOnClick.push(link.attached)),
      remove: jest.fn(() => {
        link.attached = false;
      }),
    };
    links.push(link);
    return link;
  }

  beforeEach(() => {
    jest.useFakeTimers();
    links = [];
    attachedOnClick = [];
    createObjectURL = jest.fn(() => BLOB_URL);
    revokeObjectURL = jest.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    globals.document = {
      createElement: jest.fn(createLink),
      body: {
        appendChild: jest.fn((link: FakeLink) => {
          link.attached = true;
        }),
      },
    };
  });

  afterEach(() => {
    jest.useRealTimers();
    globals.document = originalDocument;
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  });

  it('is available when the browser can create object URLs', () => {
    expect(canDownloadFiles()).toBe(true);
  });

  it('saves the file as calendar data under the given name', async () => {
    downloadIcs('BEGIN:VCALENDAR\r\n', 'yoga.ics');

    const blob = createObjectURL.mock.calls[0][0] as Blob;
    expect(blob.type).toBe('text/calendar;charset=utf-8');
    expect(await blob.text()).toBe('BEGIN:VCALENDAR\r\n');
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({ href: BLOB_URL, download: 'yoga.ics' });
    expect(attachedOnClick).toEqual([true]);
  });

  it('removes the temporary link from the page', () => {
    downloadIcs('X', 'yoga.ics');
    expect(links).toHaveLength(1);
    expect(links[0]?.remove).toHaveBeenCalled();
    expect(links[0]?.attached).toBe(false);
  });

  it('revokes the object URL only after the download started', () => {
    downloadIcs('X', 'yoga.ics');
    expect(revokeObjectURL).not.toHaveBeenCalled();
    jest.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith(BLOB_URL);
  });

  it('is unavailable without a document (native app)', () => {
    globals.document = undefined;
    expect(canDownloadFiles()).toBe(false);
    expect(() => downloadIcs('X', 'yoga.ics')).toThrow('only available on web');
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('is unavailable where the browser cannot create object URLs', () => {
    (URL as { createObjectURL: unknown }).createObjectURL = undefined;
    expect(canDownloadFiles()).toBe(false);
    expect(() => downloadIcs('X', 'yoga.ics')).toThrow('only available on web');
    expect(links).toHaveLength(0);
  });
});
