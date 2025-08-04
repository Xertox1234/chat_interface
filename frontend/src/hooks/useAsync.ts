import { useState, useEffect, useCallback, useRef } from 'react';

export interface UseAsyncState<T> {
  data: T | null;
  error: Error | null;
  isLoading: boolean;
  isError: boolean;
  isSuccess: boolean;
}

export interface UseAsyncReturn<T> extends UseAsyncState<T> {
  execute: () => Promise<void>;
  reset: () => void;
  setData: (data: T | null) => void;
}

export const useAsync = <T = any>(
  asyncFunction: () => Promise<T>,
  immediate = true
): UseAsyncReturn<T> => {
  const [state, setState] = useState<UseAsyncState<T>>({
    data: null,
    error: null,
    isLoading: immediate,
    isError: false,
    isSuccess: false
  });

  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const execute = useCallback(async () => {
    if (!isMountedRef.current) return;

    setState(prev => ({
      ...prev,
      isLoading: true,
      error: null,
      isError: false,
      isSuccess: false
    }));

    try {
      const data = await asyncFunction();
      
      if (isMountedRef.current) {
        setState({
          data,
          error: null,
          isLoading: false,
          isError: false,
          isSuccess: true
        });
      }
    } catch (error) {
      if (isMountedRef.current) {
        setState({
          data: null,
          error: error as Error,
          isLoading: false,
          isError: true,
          isSuccess: false
        });
      }
    }
  }, [asyncFunction]);

  const reset = useCallback(() => {
    setState({
      data: null,
      error: null,
      isLoading: false,
      isError: false,
      isSuccess: false
    });
  }, []);

  const setData = useCallback((data: T | null) => {
    setState(prev => ({
      ...prev,
      data,
      isSuccess: data !== null,
      error: null,
      isError: false
    }));
  }, []);

  useEffect(() => {
    if (immediate) {
      execute();
    }
  }, [execute, immediate]);

  return {
    ...state,
    execute,
    reset,
    setData
  };
};

// Hook for handling multiple async operations
export const useAsyncMultiple = <T extends Record<string, any>>(
  asyncFunctions: { [K in keyof T]: () => Promise<T[K]> },
  immediate = true
) => {
  const [states, setStates] = useState<{
    [K in keyof T]: UseAsyncState<T[K]>
  }>(() => {
    const initialStates = {} as { [K in keyof T]: UseAsyncState<T[K]> };
    Object.keys(asyncFunctions).forEach(key => {
      initialStates[key as keyof T] = {
        data: null,
        error: null,
        isLoading: immediate,
        isError: false,
        isSuccess: false
      };
    });
    return initialStates;
  });

  const execute = useCallback(async (keys?: (keyof T)[]) => {
    const keysToExecute = keys || Object.keys(asyncFunctions) as (keyof T)[];
    
    // Set loading state for selected keys
    setStates(prev => {
      const newStates = { ...prev };
      keysToExecute.forEach(key => {
        newStates[key] = {
          ...prev[key],
          isLoading: true,
          error: null,
          isError: false,
          isSuccess: false
        };
      });
      return newStates;
    });

    // Execute all async functions in parallel
    const promises = keysToExecute.map(async (key) => {
      try {
        const data = await asyncFunctions[key]();
        return { key, data, error: null };
      } catch (error) {
        return { key, data: null, error: error as Error };
      }
    });

    const results = await Promise.all(promises);

    // Update states with results
    setStates(prev => {
      const newStates = { ...prev };
      results.forEach(({ key, data, error }) => {
        newStates[key] = {
          data,
          error,
          isLoading: false,
          isError: error !== null,
          isSuccess: error === null
        };
      });
      return newStates;
    });
  }, [asyncFunctions]);

  const reset = useCallback((keys?: (keyof T)[]) => {
    const keysToReset = keys || Object.keys(asyncFunctions) as (keyof T)[];
    
    setStates(prev => {
      const newStates = { ...prev };
      keysToReset.forEach(key => {
        newStates[key] = {
          data: null,
          error: null,
          isLoading: false,
          isError: false,
          isSuccess: false
        };
      });
      return newStates;
    });
  }, [asyncFunctions]);

  useEffect(() => {
    if (immediate) {
      execute();
    }
  }, [execute, immediate]);

  return {
    states,
    execute,
    reset,
    isLoading: Object.values(states).some(state => state.isLoading),
    isError: Object.values(states).some(state => state.isError),
    isSuccess: Object.values(states).every(state => state.isSuccess)
  };
};

// Hook for retry logic
export const useAsyncWithRetry = <T = any>(
  asyncFunction: () => Promise<T>,
  maxRetries = 3,
  retryDelay = 1000,
  immediate = true
) => {
  const [retryCount, setRetryCount] = useState(0);
  const asyncState = useAsync(asyncFunction, false);

  const executeWithRetry = useCallback(async () => {
    let attempts = 0;
    
    while (attempts <= maxRetries) {
      try {
        await asyncState.execute();
        if (asyncState.isSuccess) {
          setRetryCount(attempts);
          return;
        }
      } catch (error) {
        attempts++;
        setRetryCount(attempts);
        
        if (attempts <= maxRetries) {
          await new Promise(resolve => setTimeout(resolve, retryDelay * attempts));
        } else {
          throw error;
        }
      }
    }
  }, [asyncState, maxRetries, retryDelay]);

  const reset = useCallback(() => {
    setRetryCount(0);
    asyncState.reset();
  }, [asyncState]);

  useEffect(() => {
    if (immediate) {
      executeWithRetry();
    }
  }, [executeWithRetry, immediate]);

  return {
    ...asyncState,
    retryCount,
    maxRetries,
    execute: executeWithRetry,
    reset
  };
};

// Hook for debounced async operations
export const useAsyncDebounced = <T = any>(
  asyncFunction: () => Promise<T>,
  delay = 300,
  immediate = false
) => {
  const [debouncedExecute, setDebouncedExecute] = useState<() => void>(() => () => {});
  const asyncState = useAsync(asyncFunction, false);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedExecute(() => asyncState.execute);
    }, delay);

    return () => clearTimeout(timeoutId);
  }, [asyncState.execute, delay]);

  const execute = useCallback(() => {
    debouncedExecute();
  }, [debouncedExecute]);

  useEffect(() => {
    if (immediate) {
      execute();
    }
  }, [execute, immediate]);

  return {
    ...asyncState,
    execute
  };
};