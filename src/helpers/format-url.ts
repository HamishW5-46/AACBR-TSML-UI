// format an internal link with correct query params
export function formatUrl(
  input: Partial<TSMLReactConfig['defaults']>,
  settings: TSMLReactConfig,
  includeDomain = false
) {
  const query = {};
  const { meeting, ...urlInput } = input;
  const path = meeting ?? '';

  // region, time, type, and weekday
  settings.filters
    .filter(filter => typeof urlInput[filter] !== 'undefined')
    .filter(filter => urlInput[filter]?.length)
    .forEach(filter => {
      // @ts-expect-error TODO
      query[filter] = urlInput[filter].join('/');
    });

  // distance
  if (typeof urlInput.distance !== 'undefined') {
    // @ts-expect-error TODO
    query.distance = urlInput.distance.toString();
  }

  // mode, search, and view
  settings.params.forEach(param => {
    if (param === 'meeting') {
      return;
    }

    if (
      typeof urlInput[param] !== 'undefined' &&
      urlInput[param] !== settings.defaults[param]
    ) {
      // @ts-expect-error TODO
      query[param] = urlInput[param];
    }
  });

  // create a query string with only values in use
  const queryString = new URLSearchParams(query)
    .toString()
    .replace(/%2F/g, '/')
    .replace(/%20/g, '+')
    .replace(/%2C/g, ',');

  const base = includeDomain ? window.location.origin : '';
  const pathname = path ? `/${path}/` : '/';

  return `${base}${pathname}${queryString ? `?${queryString}` : ''}`;
}
