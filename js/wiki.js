/* A3.6Pro — keyless web image search (Wikimedia Commons + Openverse) for galleries & the search panel */
window.A36 = window.A36 || {};

(function () {
  async function commons(q, limit) {
    const url = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' +
      encodeURIComponent('filetype:bitmap|drawing ' + q) +
      '&gsrnamespace=6&gsrlimit=' + limit + '&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&format=json&origin=*';
    const j = await (await fetch(url)).json();
    const pages = (j.query && j.query.pages) || {};
    return Object.values(pages).map((p) => {
      const ii = p.imageinfo && p.imageinfo[0];
      if (!ii) return null;
      return {
        thumb: ii.thumburl || ii.url, full: ii.url,
        title: (p.title || '').replace(/^File:/, ''), page: ii.descriptionurl,
        credit: ((ii.extmetadata && ii.extmetadata.Artist && ii.extmetadata.Artist.value) || '').replace(/<[^>]*>/g, '').slice(0, 60)
      };
    }).filter(Boolean);
  }

  async function openverse(q, limit) {
    const j = await (await fetch('https://api.openverse.org/v1/images/?page_size=' + limit + '&q=' + encodeURIComponent(q))).json();
    return (j.results || []).map((r) => ({
      thumb: r.thumbnail || r.url, full: r.url, title: r.title || '',
      page: r.foreign_landing_url, credit: (r.creator || '') + (r.license ? ' · ' + r.license.toUpperCase() : '')
    }));
  }

  A36.Wiki = {
    async search(q, limit) {
      limit = limit || 7;
      let items = [];
      try { items = await commons(q, limit); } catch (e) {}
      if (items.length < Math.min(3, limit)) {
        try { items = items.concat(await openverse(q, limit - items.length)); } catch (e) {}
      }
      return items.slice(0, limit);
    },
    commons, openverse
  };
})();