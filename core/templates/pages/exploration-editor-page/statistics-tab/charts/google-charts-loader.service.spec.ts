
 // Copyright 2027 The Oppia Authors. All Rights Reserved.
 //
 // Licensed under the Apache License, Version 2.0 (the "License");
 // you may not use this file except in compliance with the License.
 // You may obtain a copy of the License at
 //
 //      http://www.apache.org/licenses/LICENSE-2.0
 //
 // Unless required by applicable law or agreed to in writing, software
 // distributed under the License is distributed on an "AS-IS" BASIS,
 // WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 // See the License for the specific language governing permissions and
 // limitations under the License.

 /**
  * @fileoverview Unit tests for GoogleChartsLoaderService.
  */

import {TestBed} from '@angular/core/testing';
import {
  InsertScriptService,
  KNOWN_SCRIPTS,
} from 'services/insert-script.service';
import {GoogleChartsLoaderService} from './google-charts-loader.service';

describe('GoogleChartsLoaderService', () => {
  let service: GoogleChartsLoaderService;
  let insertScriptServiceSpy: jasmine.SpyObj<InsertScriptService>;
  let originalGoogleDescriptor: PropertyDescriptor | undefined;

  let mockGoogle: {
    charts: {
      load: jasmine.Spy;
    };
    visualization?: object;
  };

  beforeEach(() => {
    originalGoogleDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'google'
    );

    insertScriptServiceSpy = jasmine.createSpyObj(
      'InsertScriptService',
      ['loadScript']
    );

    insertScriptServiceSpy.loadScript.and.returnValue(true);

    mockGoogle = {
      charts: {
        load: jasmine.createSpy('load').and.returnValue(Promise.resolve()),
      },
      visualization: {},
    };

    Object.defineProperty(window, 'google', {
      get: () => mockGoogle,
      configurable: true,
    });

    TestBed.configureTestingModule({
      providers: [
        GoogleChartsLoaderService,
        {
          provide: InsertScriptService,
          useValue: insertScriptServiceSpy,
        },
      ],
    });

    service = TestBed.inject(GoogleChartsLoaderService);
  });

  afterEach(() => {
    if (originalGoogleDescriptor) {
      Object.defineProperty(
        window,
        'google',
        originalGoogleDescriptor
      );
    } else {
      delete (window as Window & {google?: typeof google}).google;
    }
  });

  it('should load Google Charts and initialize corechart', async () => {
    const loadPromise = service.loadCoreChartAsync();

    expect(insertScriptServiceSpy.loadScript).toHaveBeenCalledWith(
      KNOWN_SCRIPTS.GOOGLE_CHARTS,
      jasmine.any(Function),
      jasmine.any(Function)
    );

    const onLoadCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[1];

    onLoadCallback();

    await loadPromise;

    expect(mockGoogle.charts.load).toHaveBeenCalledOnceWith(
      'current',
      {packages: ['corechart']}
    );
  });

  it('should share initialization between concurrent calls', async () => {
    const firstPromise = service.loadCoreChartAsync();
    const secondPromise = service.loadCoreChartAsync();

    expect(firstPromise).toBe(secondPromise);
    expect(insertScriptServiceSpy.loadScript).toHaveBeenCalledTimes(1);

    const onLoadCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[1];

    onLoadCallback();

    await Promise.all([firstPromise, secondPromise]);

    expect(mockGoogle.charts.load).toHaveBeenCalledTimes(1);
  });

  it('should cache successful initialization', async () => {
    const firstPromise = service.loadCoreChartAsync();

    const onLoadCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[1];

    onLoadCallback();

    await firstPromise;

    const secondPromise = service.loadCoreChartAsync();

    expect(secondPromise).toBe(firstPromise);
    expect(insertScriptServiceSpy.loadScript).toHaveBeenCalledTimes(1);
    expect(mockGoogle.charts.load).toHaveBeenCalledTimes(1);

    await secondPromise;
  });

  it('should clear cached promise when script loading fails', async () => {
    const loadPromise = service.loadCoreChartAsync();

    const onErrorCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[2];

    onErrorCallback();

    await expectAsync(loadPromise).toBeRejectedWithError(
      'Failed to load Google Charts loader script.'
    );

    const retryPromise = service.loadCoreChartAsync();

    expect(insertScriptServiceSpy.loadScript).toHaveBeenCalledTimes(2);

    const retryCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[1];

    retryCallback();

    await retryPromise;

    expect(mockGoogle.charts.load).toHaveBeenCalledTimes(1);
  });

  it('should allow retry after corechart initialization fails', async () => {
    mockGoogle.charts.load.and.returnValues(
      Promise.reject(new Error('Initialization failed')),
      Promise.resolve()
    );

    const firstPromise = service.loadCoreChartAsync();

    const firstCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[1];

    firstCallback();

    await expectAsync(firstPromise).toBeRejectedWithError(
      'Initialization failed'
    );

    const retryPromise = service.loadCoreChartAsync();

    expect(insertScriptServiceSpy.loadScript).toHaveBeenCalledTimes(2);

    const retryCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[1];

    retryCallback();

    await retryPromise;

    expect(mockGoogle.charts.load).toHaveBeenCalledTimes(2);
  });

  it('should reject when Google Charts global is unavailable', async () => {
    Object.defineProperty(window, 'google', {
      get: () => undefined,
      configurable: true,
    });

    const loadPromise = service.loadCoreChartAsync();

    const onLoadCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[1];

    onLoadCallback();

    await expectAsync(loadPromise).toBeRejectedWithError(
      'Google Charts loader is unavailable.'
    );
  });

  it('should reject when Google Charts charts object is unavailable', async () => {
    Object.defineProperty(window, 'google', {
      get: () => ({}),
      configurable: true,
    });

    const loadPromise = service.loadCoreChartAsync();

    const onLoadCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[1];

    onLoadCallback();

    await expectAsync(loadPromise).toBeRejectedWithError(
      'Google Charts loader is unavailable.'
    );
  });

  it('should reject when corechart package is unavailable', async () => {
    mockGoogle.visualization = undefined;

    const loadPromise = service.loadCoreChartAsync();

    const onLoadCallback =
      insertScriptServiceSpy.loadScript.calls.mostRecent().args[1];

    onLoadCallback();

    await expectAsync(loadPromise).toBeRejectedWithError(
      'Google Charts corechart package failed to initialize.'
    );
  });
});
