import { describe, expect, it } from 'vite-plus/test';

import type { ComponentReference } from '@/types/component-reference';

import { buildComponentReferenceTocHeadings, createComponentReferenceModel } from '../componentReferenceModel';

describe('createComponentReferenceModel', () => {
  it('builds a single-part model with H3 sections for present data only', () => {
    const apiReference = {
      name: 'PlayButton',
      props: {
        size: {
          type: 'string',
        },
      },
      state: {
        pressed: {
          type: 'boolean',
        },
      },
      dataAttributes: {},
      cssCustomProperties: {},
      platforms: {},
    } as ComponentReference;

    const model = createComponentReferenceModel('PlayButton', apiReference);

    expect(model).toMatchObject({
      hasParts: false,
      heading: {
        id: 'api-reference',
        depth: 2,
        text: 'API Reference',
      },
      sections: [
        {
          key: 'props',
          title: 'Props',
          id: 'props',
          depth: 3,
        },
        {
          key: 'state',
          title: 'State',
          id: 'state',
          depth: 3,
        },
      ],
    });
  });

  it('adds an HTML-only events section', () => {
    const apiReference = {
      name: 'Slider',
      props: {},
      state: {},
      dataAttributes: {},
      cssCustomProperties: {},
      platforms: {
        html: {
          tagName: 'media-slider',
          events: [{ name: 'value-change', description: 'Fired when the value changes.' }],
        },
      },
    } satisfies ComponentReference;

    const model = createComponentReferenceModel('Slider', apiReference);

    expect(model?.sections).toEqual([
      {
        key: 'events',
        title: 'Events',
        id: 'events',
        depth: 3,
        frameworks: ['html'],
      },
    ]);
    expect(buildComponentReferenceTocHeadings(model)).toContainEqual({
      depth: 3,
      text: 'Events',
      slug: 'events',
      frameworks: ['html'],
    });
  });

  it('builds a multi-part model with framework-specific labels, descriptions, and H4 section ids', () => {
    const apiReference = {
      name: 'Controls',
      props: {},
      state: {},
      dataAttributes: {},
      cssCustomProperties: {},
      platforms: {},
      parts: {
        root: {
          name: 'Root',
          description: 'Root part',
          props: {},
          state: {
            visible: {
              type: 'boolean',
            },
          },
          dataAttributes: {
            'data-visible': {
              description: 'Visible',
            },
          },
          cssCustomProperties: {},
          platforms: {
            html: {
              tagName: 'media-controls',
              description: 'Root element',
            },
            react: {},
          },
        },
        group: {
          name: 'Group',
          description: 'Group part',
          props: {},
          state: {},
          dataAttributes: {},
          cssCustomProperties: {},
          platforms: {
            react: {},
          },
        },
      },
    } satisfies ComponentReference;

    const model = createComponentReferenceModel('Controls', apiReference);

    expect(model).toMatchObject({
      hasParts: true,
      heading: {
        id: 'api-reference',
        depth: 2,
        text: 'API Reference',
      },
      parts: [
        {
          id: 'root',
          descriptionByFramework: { react: 'Root part', html: 'Root element' },
          labelByFramework: {
            react: 'Root',
            html: 'media-controls',
          },
          frameworks: ['react', 'html'],
          componentName: 'Controls.Root',
          sections: [
            {
              key: 'state',
              title: 'State',
              id: 'root-state',
              depth: 4,
              tocKind: 'api-reference-subsection',
            },
            {
              key: 'dataAttributes',
              title: 'Data attributes',
              id: 'root-data-attributes',
              depth: 4,
              tocKind: 'api-reference-subsection',
            },
          ],
        },
        {
          id: 'group',
          descriptionByFramework: { react: 'Group part', html: 'Group part' },
          labelByFramework: {
            react: 'Group',
            html: 'Group',
          },
          frameworks: ['react'],
          componentName: 'Controls.Group',
          sections: [],
        },
      ],
    });
  });
});

describe('createComponentReferenceModel with a React Native counterpart', () => {
  const playButton = {
    name: 'PlayButton',
    props: {
      disabled: { type: 'boolean' },
      label: { type: 'string', frameworks: ['react', 'html'] },
    },
    state: { paused: { type: 'boolean' } },
    dataAttributes: { 'data-paused': { description: 'Paused' } },
    cssCustomProperties: {},
    platforms: { html: { tagName: 'media-play-button' }, 'react-native': {} },
  } satisfies ComponentReference;

  it('shares props, and keeps the state and DOM-only sections with the web frameworks', () => {
    const model = createComponentReferenceModel('PlayButton', playButton);

    expect(model?.sections).toEqual([
      { key: 'props', title: 'Props', id: 'props', depth: 3 },
      { key: 'state', title: 'State', id: 'state', depth: 3, frameworks: ['react', 'html'] },
      {
        key: 'dataAttributes',
        title: 'Data attributes',
        id: 'data-attributes',
        depth: 3,
        frameworks: ['react', 'html'],
      },
    ]);
    // The table of contents hides the State entry from React Native along with the section.
    expect(buildComponentReferenceTocHeadings(model)).toContainEqual({
      depth: 3,
      text: 'State',
      slug: 'state',
      frameworks: ['react', 'html'],
    });
  });

  it('shares state with React Native once its namespace exports `State`', () => {
    const model = createComponentReferenceModel('PlayButton', {
      ...playButton,
      platforms: { ...playButton.platforms, 'react-native': { exposesState: true } },
    });

    expect(model?.sections[1]).toEqual({ key: 'state', title: 'State', id: 'state', depth: 3 });
    expect(buildComponentReferenceTocHeadings(model)).toContainEqual({ depth: 3, text: 'State', slug: 'state' });
  });

  it('restricts the props section when React Native accepts none of the props', () => {
    const model = createComponentReferenceModel('PlayButton', {
      ...playButton,
      props: { label: playButton.props.label },
    });

    expect(model?.sections[0]).toMatchObject({ key: 'props', frameworks: ['react', 'html'] });
  });

  it('leaves React Native out of the heading when it has no table to show', () => {
    const model = createComponentReferenceModel('PlayButton', {
      ...playButton,
      props: { label: playButton.props.label },
    });

    expect(buildComponentReferenceTocHeadings(model)[0]).toEqual({
      depth: 2,
      text: 'API Reference',
      slug: 'api-reference',
      frameworks: ['react', 'html'],
    });
    // One shared prop is enough to bring the heading back.
    expect(buildComponentReferenceTocHeadings(createComponentReferenceModel('PlayButton', playButton))[0]).toEqual({
      depth: 2,
      text: 'API Reference',
      slug: 'api-reference',
    });
  });

  it('keeps the props section for React Native when its only row is a prop it types itself', () => {
    const model = createComponentReferenceModel('PlayButton', {
      ...playButton,
      props: { children: { type: 'ReactNode', frameworks: ['react'], reactNative: { type: 'function' } } },
    });

    expect(model?.sections[0]).toMatchObject({ key: 'props', frameworks: ['react', 'react-native'] });
  });

  it('labels and describes a part from its React Native platform', () => {
    const model = createComponentReferenceModel('TimeSlider', {
      name: 'TimeSlider',
      props: {},
      state: {},
      dataAttributes: {},
      cssCustomProperties: {},
      platforms: {},
      parts: {
        root: {
          name: 'Root',
          description: 'Renders a `<div>` element.',
          props: {},
          state: { value: { type: 'number' } },
          dataAttributes: { 'data-dragging': { description: 'Dragging' } },
          cssCustomProperties: {},
          platforms: {
            html: { tagName: 'media-time-slider' },
            react: {},
            'react-native': { name: 'TimeSlider', description: 'Seeks through the media.' },
          },
        },
        thumb: {
          name: 'Thumb',
          description: 'The thumb.',
          props: {},
          state: {},
          dataAttributes: {},
          cssCustomProperties: {},
          platforms: { react: {}, 'react-native': {} },
        },
      },
    });

    expect(model?.parts[0]).toMatchObject({
      frameworks: ['react', 'html', 'react-native'],
      labelByFramework: { react: 'Root', html: 'media-time-slider', 'react-native': 'TimeSlider' },
      descriptionByFramework: { 'react-native': 'Seeks through the media.' },
    });
    // The React description is about DOM output, so React Native does not borrow it.
    expect(model?.parts[1]?.descriptionByFramework['react-native']).toBeUndefined();
    expect(model?.parts[1]?.labelByFramework['react-native']).toBe('Thumb');

    expect(buildComponentReferenceTocHeadings(model)).toEqual(
      expect.arrayContaining([
        { depth: 3, text: 'TimeSlider', slug: 'root', frameworks: ['react-native'] },
        // Neither part's namespace exports `State`, so React Native gets no State entry.
        {
          depth: 4,
          text: 'State',
          slug: 'root-state',
          tocKind: 'api-reference-subsection',
          frameworks: ['react', 'html'],
        },
        {
          depth: 4,
          text: 'Data attributes',
          slug: 'root-data-attributes',
          tocKind: 'api-reference-subsection',
          frameworks: ['react', 'html'],
        },
      ])
    );
  });
});

describe('buildComponentReferenceTocHeadings', () => {
  it('creates TOC headings with API H4 metadata for multi-part sections', () => {
    const apiReference = {
      name: 'Controls',
      props: {},
      state: {},
      dataAttributes: {},
      cssCustomProperties: {},
      platforms: {},
      parts: {
        root: {
          name: 'Root',
          props: {},
          state: {
            visible: {
              type: 'boolean',
            },
          },
          dataAttributes: {
            'data-visible': {
              description: 'Visible',
            },
          },
          cssCustomProperties: {},
          platforms: {
            html: {
              tagName: 'media-controls',
            },
            react: {},
          },
        },
      },
    };

    const model = createComponentReferenceModel('Controls', apiReference);
    const headings = buildComponentReferenceTocHeadings(model);

    expect(headings).toEqual([
      {
        depth: 2,
        text: 'API Reference',
        slug: 'api-reference',
      },
      {
        depth: 3,
        text: 'Root',
        slug: 'root',
        frameworks: ['react'],
      },
      {
        depth: 3,
        text: 'media-controls',
        slug: 'root',
        frameworks: ['html'],
      },
      // The part has no React Native counterpart, so its subsections name the frameworks it is built for.
      {
        depth: 4,
        text: 'State',
        slug: 'root-state',
        tocKind: 'api-reference-subsection',
        frameworks: ['react', 'html'],
      },
      {
        depth: 4,
        text: 'Data attributes',
        slug: 'root-data-attributes',
        tocKind: 'api-reference-subsection',
        frameworks: ['react', 'html'],
      },
    ]);
  });

  it('filters part headings by framework and adds frameworks to single-platform subsections', () => {
    const apiReference = {
      name: 'Popover',
      props: {},
      state: {},
      dataAttributes: {},
      cssCustomProperties: {},
      platforms: {},
      parts: {
        trigger: {
          name: 'Trigger',
          props: {
            onClick: { type: '() => void', frameworks: ['react'] },
          },
          state: {},
          dataAttributes: {},
          cssCustomProperties: {},
          platforms: {
            react: {},
          },
        },
      },
    } satisfies ComponentReference;

    const model = createComponentReferenceModel('Popover', apiReference);
    const headings = buildComponentReferenceTocHeadings(model);

    expect(headings).toEqual([
      {
        depth: 2,
        text: 'API Reference',
        slug: 'api-reference',
      },
      {
        depth: 3,
        text: 'Trigger',
        slug: 'trigger',
        frameworks: ['react'],
      },
      {
        depth: 4,
        text: 'Props',
        slug: 'trigger-props',
        tocKind: 'api-reference-subsection',
        frameworks: ['react'],
      },
    ]);
  });

  it('restricts a shared part props section to its prop frameworks', () => {
    const apiReference = {
      name: 'TimeSlider',
      props: {},
      state: {},
      dataAttributes: {},
      cssCustomProperties: {},
      platforms: {},
      parts: {
        chapters: {
          name: 'Chapters',
          props: {
            renderChapter: { type: '() => ReactElement', frameworks: ['react'] },
          },
          state: {},
          dataAttributes: {},
          cssCustomProperties: {},
          platforms: {
            html: { tagName: 'media-time-slider-chapters' },
            react: {},
          },
        },
      },
    } satisfies ComponentReference;

    const model = createComponentReferenceModel('TimeSlider', apiReference);

    expect(model?.parts[0]?.sections).toMatchObject([
      {
        key: 'props',
        frameworks: ['react'],
      },
    ]);
    expect(buildComponentReferenceTocHeadings(model)).toContainEqual({
      depth: 4,
      text: 'Props',
      slug: 'chapters-props',
      tocKind: 'api-reference-subsection',
      frameworks: ['react'],
    });
  });
});
